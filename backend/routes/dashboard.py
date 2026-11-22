"""Role-aware dashboard summaries.

Each dashboard needs six to eight independent summaries. Running them one at a
time costs one network round trip each, which is slow against a hosted MySQL,
so every dashboard gathers its statements into a single ``query_batch`` call
(the member view needs two, because its comment lookup depends on the member's
task ids).
"""
from datetime import date, timedelta

from flask import Blueprint, g

from database import query_batch
from middleware.auth import auth_required
from services import access
from utils import ok

bp = Blueprint("dashboard", __name__, url_prefix="/api/dashboard")

STATUSES = ["To Do", "In Progress", "Under Review", "Completed"]


def _fill_statuses(rows):
    counts = {row["status"]: int(row["count"]) for row in rows}
    return [{"status": status, "count": counts.get(status, 0)} for status in STATUSES]


def _upcoming_statement(where: str, params: list, limit: int = 6):
    return (
        f"""{access.TASK_SELECT}
            WHERE {where} AND t.status <> 'Completed'
              AND t.deadline IS NOT NULL
              AND t.deadline BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 14 DAY)
            ORDER BY t.deadline ASC LIMIT {limit}""",
        params,
    )


def _manager_dashboard(user: dict):
    uid = user["user_id"]
    (
        project_counts,
        task_counts,
        status_rows,
        project_rows,
        member_rows,
        activity,
        team_size,
        upcoming,
    ) = query_batch([
        (
            """SELECT COUNT(*) AS total_projects,
                      SUM(status = 'active') AS active_projects,
                      SUM(status = 'planning') AS planning_projects,
                      SUM(status = 'completed') AS completed_projects
                 FROM projects WHERE manager_id = %s""",
            (uid,),
        ),
        (
            """SELECT COUNT(*) AS total_tasks,
                      SUM(t.status = 'Completed') AS completed_tasks,
                      SUM(t.status <> 'Completed') AS pending_tasks,
                      SUM(t.status = 'In Progress') AS in_progress_tasks,
                      SUM(t.status = 'Under Review') AS review_tasks,
                      SUM(t.deadline IS NOT NULL AND t.deadline < CURDATE()
                          AND t.status <> 'Completed') AS overdue_tasks,
                      COALESCE(ROUND(AVG(CASE t.status
                          WHEN 'To Do' THEN 0 WHEN 'In Progress' THEN 40
                          WHEN 'Under Review' THEN 75 ELSE 100 END)), 0) AS overall_progress
                 FROM tasks t JOIN projects p ON p.project_id = t.project_id
                WHERE p.manager_id = %s""",
            (uid,),
        ),
        (
            """SELECT t.status, COUNT(*) AS count FROM tasks t
                 JOIN projects p ON p.project_id = t.project_id
                WHERE p.manager_id = %s GROUP BY t.status""",
            (uid,),
        ),
        (
            """SELECT p.project_id, p.project_name, p.status, p.deadline,
                      COUNT(t.task_id) AS total_tasks,
                      SUM(t.status = 'Completed') AS completed_tasks,
                      COALESCE(ROUND(AVG(CASE t.status
                          WHEN 'To Do' THEN 0 WHEN 'In Progress' THEN 40
                          WHEN 'Under Review' THEN 75 ELSE 100 END)), 0) AS progress
                 FROM projects p LEFT JOIN tasks t ON t.project_id = p.project_id
                WHERE p.manager_id = %s
                GROUP BY p.project_id, p.project_name, p.status, p.deadline
                ORDER BY p.created_at DESC LIMIT 8""",
            (uid,),
        ),
        (
            """SELECT u.user_id, u.name,
                      COUNT(t.task_id) AS total_tasks,
                      SUM(t.status = 'Completed') AS completed_tasks,
                      SUM(t.status <> 'Completed' AND t.deadline < CURDATE()) AS overdue_tasks
                 FROM users u
                 JOIN team_members tm ON tm.user_id = u.user_id
                 JOIN project_teams pt ON pt.team_id = tm.team_id
                 JOIN projects p ON p.project_id = pt.project_id AND p.manager_id = %s
                 LEFT JOIN tasks t ON t.assigned_to = u.user_id AND t.project_id = p.project_id
                GROUP BY u.user_id, u.name
                ORDER BY total_tasks DESC, u.name LIMIT 8""",
            (uid,),
        ),
        (
            """SELECT al.activity_id, al.action, al.entity_type, al.created_at,
                      u.name AS user_name, u.role AS user_role
                 FROM activity_logs al JOIN users u ON u.user_id = al.user_id
                WHERE u.user_id IN (
                    SELECT DISTINCT tm.user_id FROM team_members tm
                      JOIN project_teams pt ON pt.team_id = tm.team_id
                      JOIN projects p ON p.project_id = pt.project_id
                     WHERE p.manager_id = %s)
                   OR u.user_id = %s
                ORDER BY al.created_at DESC LIMIT 8""",
            [uid, uid],
        ),
        (
            """SELECT COUNT(DISTINCT tm.user_id) AS n FROM team_members tm
                 JOIN project_teams pt ON pt.team_id = tm.team_id
                 JOIN projects p ON p.project_id = pt.project_id
                WHERE p.manager_id = %s""",
            (uid,),
        ),
        _upcoming_statement("p.manager_id = %s", [uid]),
    ])

    project_counts = project_counts[0] if project_counts else {}
    task_counts = task_counts[0] if task_counts else {}
    team_count = team_size[0]["n"] if team_size else 0

    return {
        "role": "project_lead",
        "stats": {
            **(project_counts or {}),
            **(task_counts or {}),
            "team_size": int(team_count or 0),
        },
        "status_distribution": _fill_statuses(status_rows),
        "project_progress": project_rows,
        "member_contributions": member_rows,
        "upcoming_deadlines": upcoming,
        "recent_activity": activity,
    }


def _oversight_dashboard(user: dict):
    """Programme manager view: every project, team and task in the workspace."""
    counts, status_rows, project_rows, member_rows, activity, upcoming = query_batch([
        (
            """SELECT
                 (SELECT COUNT(*) FROM projects) AS total_projects,
                 (SELECT COUNT(*) FROM projects WHERE status = 'active') AS active_projects,
                 (SELECT COUNT(*) FROM projects WHERE status = 'planning') AS planning_projects,
                 (SELECT COUNT(*) FROM projects WHERE status = 'completed') AS completed_projects,
                 (SELECT COUNT(*) FROM tasks) AS total_tasks,
                 (SELECT COUNT(*) FROM tasks WHERE status = 'Completed') AS completed_tasks,
                 (SELECT COUNT(*) FROM tasks WHERE status <> 'Completed') AS pending_tasks,
                 (SELECT COUNT(*) FROM tasks WHERE status = 'In Progress') AS in_progress_tasks,
                 (SELECT COUNT(*) FROM tasks WHERE status = 'Under Review') AS review_tasks,
                 (SELECT COUNT(*) FROM tasks WHERE status <> 'Completed'
                    AND deadline IS NOT NULL AND deadline < CURDATE()) AS overdue_tasks,
                 (SELECT COUNT(*) FROM teams) AS total_teams,
                 (SELECT COUNT(DISTINCT user_id) FROM team_members) AS total_members,
                 COALESCE((SELECT ROUND(AVG(CASE status
                     WHEN 'To Do' THEN 0 WHEN 'In Progress' THEN 40
                     WHEN 'Under Review' THEN 75 ELSE 100 END)) FROM tasks), 0) AS overall_progress""",
            (),
        ),
        ("SELECT status, COUNT(*) AS count FROM tasks GROUP BY status", ()),
        (
            """SELECT p.project_id, p.project_name, p.status, p.deadline,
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
                GROUP BY p.project_id, p.project_name, p.status, p.deadline, m.name
                ORDER BY (p.status = 'completed'), p.deadline IS NULL, p.deadline ASC LIMIT 10""",
            (),
        ),
        (
            """SELECT u.user_id, u.name,
                      COUNT(t.task_id) AS total_tasks,
                      SUM(t.status = 'Completed') AS completed_tasks,
                      SUM(t.status <> 'Completed' AND t.deadline < CURDATE()) AS overdue_tasks
                 FROM users u
                 JOIN team_members tm ON tm.user_id = u.user_id
                 LEFT JOIN tasks t ON t.assigned_to = u.user_id
                WHERE u.account_status = 'active'
                GROUP BY u.user_id, u.name
                ORDER BY total_tasks DESC, u.name LIMIT 10""",
            (),
        ),
        (
            """SELECT al.activity_id, al.action, al.entity_type, al.created_at,
                      u.name AS user_name, u.role AS user_role
                 FROM activity_logs al LEFT JOIN users u ON u.user_id = al.user_id
                ORDER BY al.created_at DESC LIMIT 8""",
            (),
        ),
        _upcoming_statement("1 = 1", []),
    ])

    return {
        "role": "manager",
        "stats": counts[0] if counts else {},
        "status_distribution": _fill_statuses(status_rows),
        "project_progress": project_rows,
        "member_contributions": member_rows,
        "upcoming_deadlines": upcoming,
        "recent_activity": activity,
    }


def _member_dashboard(user: dict):
    uid = user["user_id"]
    counts, status_rows, assigned, my_tasks = query_batch([
        (
            """SELECT COUNT(*) AS total_tasks,
                      SUM(status = 'To Do') AS todo_tasks,
                      SUM(status = 'In Progress') AS in_progress_tasks,
                      SUM(status = 'Under Review') AS review_tasks,
                      SUM(status = 'Completed') AS completed_tasks,
                      SUM(status <> 'Completed' AND deadline < CURDATE()) AS overdue_tasks,
                      SUM(deadline >= CURDATE() AND status <> 'Completed') AS pending_tasks,
                      COALESCE(ROUND(AVG(CASE status
                          WHEN 'To Do' THEN 0 WHEN 'In Progress' THEN 40
                          WHEN 'Under Review' THEN 75 ELSE 100 END)), 0) AS completion_percentage
                 FROM tasks WHERE assigned_to = %s""",
            (uid,),
        ),
        (
            "SELECT status, COUNT(*) AS count FROM tasks WHERE assigned_to = %s GROUP BY status",
            (uid,),
        ),
        (
            f"""{access.TASK_SELECT} WHERE t.assigned_to = %s
                ORDER BY (t.status = 'Completed'), t.deadline IS NULL, t.deadline ASC LIMIT 8""",
            (uid,),
        ),
        ("SELECT task_id FROM tasks WHERE assigned_to = %s", (uid,)),
    ])

    ids = [row["task_id"] for row in my_tasks]
    comments = []
    if ids:
        placeholders = ", ".join(["%s"] * len(ids))
        # Second round trip only because the comment query needs the task ids.
        comments, upcoming = query_batch([
            (
                f"""SELECT c.comment_id, c.task_id, c.comment_text, c.created_at,
                           u.name AS user_name, t.title AS task_title
                      FROM comments c JOIN users u ON u.user_id = c.user_id
                      JOIN tasks t ON t.task_id = c.task_id
                     WHERE c.task_id IN ({placeholders})
                     ORDER BY c.created_at DESC LIMIT 6""",
                ids,
            ),
            _upcoming_statement("t.assigned_to = %s", [uid]),
        ])
    else:
        upcoming = query_batch([_upcoming_statement("t.assigned_to = %s", [uid])])[0]

    return {
        "role": "team_member",
        "stats": counts[0] if counts else {},
        "status_distribution": _fill_statuses(status_rows),
        "assigned_tasks": assigned,
        "upcoming_deadlines": upcoming,
        "recent_comments": comments,
    }


def _admin_dashboard(user: dict):
    (
        user_counts,
        totals,
        status_rows,
        daily,
        project_stats,
        recent_activity,
        role_distribution,
    ) = query_batch([
        (
            """SELECT COUNT(*) AS total_users,
                      SUM(role = 'project_lead') AS total_managers,
                      SUM(role = 'team_member') AS total_members,
                      SUM(role = 'admin') AS total_admins,
                      SUM(account_status = 'active') AS active_users,
                      SUM(account_status = 'inactive') AS inactive_users
                 FROM users""",
            (),
        ),
        (
            """SELECT (SELECT COUNT(*) FROM teams) AS total_teams,
                      (SELECT COUNT(*) FROM projects) AS total_projects,
                      (SELECT COUNT(*) FROM tasks) AS total_tasks,
                      (SELECT COUNT(*) FROM tasks WHERE status = 'Completed') AS completed_tasks,
                      (SELECT COUNT(*) FROM tasks WHERE status <> 'Completed'
                         AND deadline < CURDATE()) AS overdue_tasks,
                      (SELECT COUNT(*) FROM comments) AS total_comments,
                      (SELECT COUNT(*) FROM attachments) AS total_attachments""",
            (),
        ),
        ("SELECT status, COUNT(*) AS count FROM tasks GROUP BY status", ()),
        (
            """SELECT DATE(created_at) AS day, COUNT(*) AS count
                 FROM activity_logs
                WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 13 DAY)
                GROUP BY DATE(created_at) ORDER BY day""",
            (),
        ),
        (
            """SELECT p.project_id, p.project_name, p.status, p.deadline, m.name AS manager_name,
                      COUNT(t.task_id) AS total_tasks,
                      SUM(t.status = 'Completed') AS completed_tasks,
                      SUM(t.status <> 'Completed' AND t.deadline < CURDATE()) AS overdue_tasks,
                      COALESCE(ROUND(AVG(CASE t.status
                          WHEN 'To Do' THEN 0 WHEN 'In Progress' THEN 40
                          WHEN 'Under Review' THEN 75 ELSE 100 END)), 0) AS progress
                 FROM projects p
                 LEFT JOIN users m ON m.user_id = p.manager_id
                 LEFT JOIN tasks t ON t.project_id = p.project_id
                GROUP BY p.project_id, p.project_name, p.status, p.deadline, m.name
                ORDER BY p.created_at DESC LIMIT 8""",
            (),
        ),
        (
            """SELECT al.activity_id, al.action, al.entity_type, al.entity_id, al.created_at,
                      u.name AS user_name, u.role AS user_role
                 FROM activity_logs al LEFT JOIN users u ON u.user_id = al.user_id
                ORDER BY al.created_at DESC LIMIT 10""",
            (),
        ),
        ("SELECT role, COUNT(*) AS count FROM users GROUP BY role", ()),
    ])

    user_counts = user_counts[0] if user_counts else {}
    totals = totals[0] if totals else {}

    by_day = {str(row["day"]): int(row["count"]) for row in daily}
    start = date.today() - timedelta(days=13)
    system_activity = [
        {"day": str(start + timedelta(days=i)),
         "count": by_day.get(str(start + timedelta(days=i)), 0)}
        for i in range(14)
    ]

    return {
        "role": "admin",
        "stats": {**user_counts, **totals},
        "status_distribution": _fill_statuses(status_rows),
        "system_activity": system_activity,
        "project_stats": project_stats,
        "recent_activity": recent_activity,
        "role_distribution": role_distribution,
    }


def build_dashboard(user: dict) -> dict:
    """The payload for a role's dashboard (also returned by sign-in)."""
    if user["role"] == "admin":
        return _admin_dashboard(user)
    if user["role"] == "manager":
        return _oversight_dashboard(user)
    if user["role"] == "project_lead":
        return _manager_dashboard(user)
    return _member_dashboard(user)


@bp.get("")
@auth_required()
def dashboard():
    return ok(build_dashboard(g.user))
