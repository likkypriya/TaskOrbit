"""Reports and analytics, scoped by role, with CSV export."""
import csv
import io
from datetime import date, timedelta

from flask import Blueprint, Response, g, request

from database import query_all, query_one
from middleware.auth import auth_required
from services import access
from utils import ApiError, ok, parse_date

bp = Blueprint("reports", __name__, url_prefix="/api/reports")


def _range():
    today = date.today()
    start = parse_date(request.args.get("from"), "From date") or (today - timedelta(days=90))
    end = parse_date(request.args.get("to"), "To date") or today
    if start > end:
        raise ApiError("The start date must be before the end date.", 422)
    return start, end


def _csv(filename: str, headers: list[str], rows: list[dict]):
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(headers)
    for row in rows:
        writer.writerow(["" if row.get(h) is None else row.get(h) for h in headers])
    payload = "\ufeff" + buffer.getvalue()  # BOM so Excel reads UTF-8
    return Response(
        payload,
        mimetype="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


def _wants_csv() -> bool:
    return request.args.get("format") == "csv"


# ---------------------------------------------------------------------
# Project completion report
# ---------------------------------------------------------------------
@bp.get("/project-completion")
@auth_required()
def project_completion():
    start, end = _range()
    scope, params = access.project_scope(g.user)
    rows = query_all(
        f"""SELECT p.project_id, p.project_name, p.status, p.start_date, p.deadline,
                   m.name AS manager_name,
                   COUNT(t.task_id) AS total_tasks,
                   SUM(t.status = 'Completed') AS completed_tasks,
                   SUM(t.status <> 'Completed' AND t.deadline < CURDATE()) AS overdue_tasks,
                   COALESCE(ROUND(AVG(CASE t.status
                       WHEN 'To Do' THEN 0 WHEN 'In Progress' THEN 40
                       WHEN 'Under Review' THEN 75 ELSE 100 END)), 0) AS progress
              FROM projects p
              LEFT JOIN users m ON m.user_id = p.manager_id
              LEFT JOIN tasks t ON t.project_id = p.project_id
             WHERE ({scope})
               AND (p.start_date IS NULL OR p.start_date <= %s)
               AND (p.deadline IS NULL OR p.deadline >= %s)
             GROUP BY p.project_id, p.project_name, p.status, p.start_date, p.deadline, m.name
             ORDER BY progress DESC, p.project_name""",
        params + [end, start],
    )
    totals = {
        "projects": len(rows),
        "tasks": sum(int(r["total_tasks"] or 0) for r in rows),
        "completed": sum(int(r["completed_tasks"] or 0) for r in rows),
        "overdue": sum(int(r["overdue_tasks"] or 0) for r in rows),
        "average_progress": round(
            sum(int(r["progress"] or 0) for r in rows) / len(rows), 1
        ) if rows else 0,
    }
    if _wants_csv():
        return _csv("project-completion-report.csv",
                    ["project_name", "manager_name", "status", "start_date", "deadline",
                     "total_tasks", "completed_tasks", "overdue_tasks", "progress"], rows)
    return ok({"range": {"from": str(start), "to": str(end)}, "items": rows, "totals": totals})


# ---------------------------------------------------------------------
# Task status report
# ---------------------------------------------------------------------
@bp.get("/task-status")
@auth_required()
def task_status():
    start, end = _range()
    scope, params = access.task_scope(g.user)
    filters = f"""({scope})
        AND (t.start_date IS NULL OR t.start_date <= %s)
        AND (t.deadline IS NULL OR t.deadline >= %s)"""
    rows = query_all(
        f"""SELECT t.task_id, t.title, t.priority, t.status, t.start_date, t.deadline,
                   p.project_name, u.name AS assignee_name,
                   CASE t.status
                     WHEN 'To Do' THEN 0 WHEN 'In Progress' THEN 40
                     WHEN 'Under Review' THEN 75 ELSE 100 END AS progress
              FROM tasks t
              JOIN projects p ON p.project_id = t.project_id
              LEFT JOIN users u ON u.user_id = t.assigned_to
             WHERE {filters}
             ORDER BY p.project_name, t.deadline IS NULL, t.deadline""",
        params + [end, start],
    )
    by_status = query_all(
        f"""SELECT t.status, COUNT(*) AS count FROM tasks t
              JOIN projects p ON p.project_id = t.project_id
             WHERE {filters} GROUP BY t.status""",
        params + [end, start],
    )
    by_priority = query_all(
        f"""SELECT t.priority, COUNT(*) AS count FROM tasks t
              JOIN projects p ON p.project_id = t.project_id
             WHERE {filters} GROUP BY t.priority""",
        params + [end, start],
    )
    if _wants_csv():
        return _csv("task-status-report.csv",
                    ["task_id", "title", "project_name", "assignee_name", "priority",
                     "status", "start_date", "deadline", "progress"], rows)
    return ok({
        "range": {"from": str(start), "to": str(end)},
        "items": rows,
        "by_status": by_status,
        "by_priority": by_priority,
        "total": len(rows),
    })


# ---------------------------------------------------------------------
# Overdue / pending report
# ---------------------------------------------------------------------
@bp.get("/overdue")
@auth_required()
def overdue_tasks():
    scope, params = access.task_scope(g.user)
    rows = query_all(
        f"""SELECT t.task_id, t.title, t.status, t.priority, t.deadline,
                   p.project_name, u.name AS assignee_name,
                   DATEDIFF(CURDATE(), t.deadline) AS days_overdue
              FROM tasks t
              JOIN projects p ON p.project_id = t.project_id
              LEFT JOIN users u ON u.user_id = t.assigned_to
             WHERE ({scope}) AND t.status <> 'Completed'
               AND t.deadline IS NOT NULL AND t.deadline < CURDATE()
             ORDER BY days_overdue DESC""",
        params,
    )
    pending = query_all(
        f"""SELECT t.status, COUNT(*) AS count FROM tasks t
              JOIN projects p ON p.project_id = t.project_id
             WHERE ({scope}) AND t.status <> 'Completed'
             GROUP BY t.status""",
        params,
    )
    if _wants_csv():
        return _csv("overdue-tasks-report.csv",
                    ["task_id", "title", "project_name", "assignee_name", "priority",
                     "status", "deadline", "days_overdue"], rows)
    return ok({"items": rows, "total": len(rows), "pending_by_status": pending})


# ---------------------------------------------------------------------
# Member performance report
# ---------------------------------------------------------------------
@bp.get("/member-performance")
@auth_required()
def member_performance():
    user = g.user
    if user["role"] == "team_member":
        where = "u.user_id = %s"
        params = [user["user_id"]]
    elif user["role"] == "project_lead":
        where = """u.user_id IN (
            SELECT tm.user_id FROM team_members tm
              JOIN project_teams pt ON pt.team_id = tm.team_id
              JOIN projects p ON p.project_id = pt.project_id
             WHERE p.manager_id = %s)"""
        params = [user["user_id"]]
    else:
        where = "u.role = 'team_member'"
        params = []

    rows = query_all(
        f"""SELECT u.user_id, u.name AS member_name, u.email,
                   COUNT(t.task_id) AS total_tasks,
                   SUM(t.status = 'Completed') AS completed_tasks,
                   SUM(t.status = 'In Progress') AS in_progress_tasks,
                   SUM(t.status = 'Under Review') AS review_tasks,
                   SUM(t.status <> 'Completed' AND t.deadline < CURDATE()) AS overdue_tasks,
                   CASE WHEN COUNT(t.task_id) = 0 THEN 0
                        ELSE ROUND(SUM(t.status = 'Completed') * 100 / COUNT(t.task_id), 1)
                   END AS completion_rate,
                   COALESCE(ROUND(AVG(CASE t.status
                       WHEN 'To Do' THEN 0 WHEN 'In Progress' THEN 40
                       WHEN 'Under Review' THEN 75 ELSE 100 END)), 0) AS avg_progress
              FROM users u
              LEFT JOIN tasks t ON t.assigned_to = u.user_id
             WHERE {where}
             GROUP BY u.user_id, u.name, u.email
             ORDER BY completion_rate DESC, total_tasks DESC""",
        params,
    )
    if _wants_csv():
        return _csv("member-performance-report.csv",
                    ["member_name", "email", "total_tasks", "completed_tasks",
                     "in_progress_tasks", "review_tasks", "overdue_tasks", "completion_rate"],
                    rows)
    return ok({"items": rows})


# ---------------------------------------------------------------------
# Team productivity report
# ---------------------------------------------------------------------
@bp.get("/team-productivity")
@auth_required()
def team_productivity():
    scope, params = access.team_scope(g.user)
    rows = query_all(
        f"""SELECT tm.team_id, tm.team_name,
                   (SELECT COUNT(*) FROM team_members x WHERE x.team_id = tm.team_id) AS members,
                   COUNT(t.task_id) AS total_tasks,
                   SUM(t.status = 'Completed') AS completed_tasks,
                   SUM(t.status <> 'Completed' AND t.deadline < CURDATE()) AS overdue_tasks,
                   CASE WHEN COUNT(t.task_id) = 0 THEN 0
                        ELSE ROUND(SUM(t.status = 'Completed') * 100 / COUNT(t.task_id), 1)
                   END AS completion_rate
              FROM teams tm
              LEFT JOIN project_teams pt ON pt.team_id = tm.team_id
              LEFT JOIN tasks t ON t.project_id = pt.project_id
             WHERE ({scope})
             GROUP BY tm.team_id, tm.team_name
             ORDER BY completion_rate DESC""",
        params,
    )
    if _wants_csv():
        return _csv("team-productivity-report.csv",
                    ["team_name", "members", "total_tasks", "completed_tasks",
                     "overdue_tasks", "completion_rate"], rows)
    return ok({"items": rows})


# ---------------------------------------------------------------------
# System activity report (admin and manager)
# ---------------------------------------------------------------------
@bp.get("/system-activity")
@auth_required("admin", "manager")
def system_activity():
    start, end = _range()
    daily = query_all(
        """SELECT DATE(created_at) AS day, COUNT(*) AS actions,
                  COUNT(DISTINCT user_id) AS active_users
             FROM activity_logs
            WHERE DATE(created_at) BETWEEN %s AND %s
            GROUP BY DATE(created_at) ORDER BY day""",
        (start, end),
    )
    per_user = query_all(
        """SELECT u.user_id, u.name, u.role, COUNT(al.activity_id) AS actions
             FROM activity_logs al JOIN users u ON u.user_id = al.user_id
            WHERE DATE(al.created_at) BETWEEN %s AND %s
            GROUP BY u.user_id, u.name, u.role
            ORDER BY actions DESC LIMIT 25""",
        (start, end),
    )
    by_entity = query_all(
        """SELECT entity_type, COUNT(*) AS count FROM activity_logs
            WHERE DATE(created_at) BETWEEN %s AND %s
            GROUP BY entity_type ORDER BY count DESC""",
        (start, end),
    )
    if _wants_csv():
        return _csv("system-activity-report.csv",
                    ["day", "actions", "active_users"], daily)
    return ok({
        "range": {"from": str(start), "to": str(end)},
        "daily": daily,
        "per_user": per_user,
        "by_entity": by_entity,
    })
