"""Project management."""
from flask import Blueprint, g, request

from database import execute, query_all, query_batch, query_one
from middleware.auth import auth_required
from services import access
from services.activity import log_activity, notify
from utils import (
    ApiError, get_json, ok, pagination_args, parse_date, parse_enum, parse_int, text,
)

bp = Blueprint("projects", __name__, url_prefix="/api/projects")

STATUSES = ("planning", "active", "on_hold", "completed")

SORTS = {
    "newest": "p.created_at DESC",
    "deadline": "p.deadline IS NULL, p.deadline ASC",
    "name": "p.project_name ASC",
    "progress": "progress DESC",
    "status": "FIELD(p.status, 'active', 'planning', 'on_hold', 'completed')",
}


_PROJECT_MEMBERS_SQL = """
SELECT DISTINCT u.user_id, u.name, u.email, u.role, u.job_title
     FROM users u
     JOIN team_members tm ON tm.user_id = u.user_id
     JOIN project_teams pt ON pt.team_id = tm.team_id
    WHERE pt.project_id = %s AND u.account_status = 'active'
    UNION
   SELECT u.user_id, u.name, u.email, u.role, u.job_title
     FROM projects p JOIN users u ON u.user_id = p.manager_id
    WHERE p.project_id = %s
   UNION
   SELECT u.user_id, u.name, u.email, u.role, u.job_title
     FROM projects p JOIN users u ON u.user_id = p.created_by
    WHERE p.project_id = %s"""


def _project_members_for_assign(project_id: int):
    return query_all(
        _PROJECT_MEMBERS_SQL,
        (project_id, project_id, project_id),
    )


@bp.get("")
@auth_required()
def list_projects():
    search = (request.args.get("search") or "").strip()
    status = request.args.get("status") or ""
    sort = request.args.get("sort") or "newest"
    page, per_page, offset = pagination_args(request.args)

    scope, params = access.project_scope(g.user)
    where, where_params = [f"({scope})"], list(params)
    if search:
        where.append("(p.project_name LIKE %s OR p.description LIKE %s)")
        like = f"%{search}%"
        where_params += [like, like]
    if status in STATUSES:
        where.append("p.status = %s")
        where_params.append(status)

    clause = " AND ".join(where)
    total = query_one(f"SELECT COUNT(*) AS total FROM projects p WHERE {clause}", where_params)["total"]
    rows = query_all(
        f"""{access.PROJECT_SELECT} WHERE {clause}
            ORDER BY {SORTS.get(sort, SORTS['newest'])} LIMIT %s OFFSET %s""",
        where_params + [per_page, offset],
    )
    return ok({"items": rows, "total": total, "page": page, "per_page": per_page})


@bp.get("/<int:project_id>")
@auth_required()
def get_project(project_id: int):
    project = access.require_project_view(g.user, project_id)
    task_scope, task_params = access.task_scope(g.user)
    # One round trip for every panel on the project page.
    teams, members, tasks, breakdown = query_batch([
        (
            """SELECT tm.team_id, tm.team_name FROM project_teams pt
                 JOIN teams tm ON tm.team_id = pt.team_id
                WHERE pt.project_id = %s ORDER BY tm.team_name""",
            (project_id,),
        ),
        (_PROJECT_MEMBERS_SQL, (project_id, project_id, project_id)),
        (
            f"""{access.TASK_SELECT} WHERE t.project_id = %s AND ({task_scope})
                ORDER BY t.deadline IS NULL, t.deadline ASC, t.priority""",
            [project_id] + task_params,
        ),
        (
            """SELECT u.user_id, u.name,
                      COUNT(t.task_id) AS total_tasks,
                      SUM(t.status = 'Completed') AS completed_tasks,
                      SUM(t.status <> 'Completed' AND t.deadline < CURDATE()) AS overdue_tasks
                 FROM tasks t JOIN users u ON u.user_id = t.assigned_to
                WHERE t.project_id = %s
                GROUP BY u.user_id, u.name ORDER BY completed_tasks DESC""",
            (project_id,),
        ),
    ])
    project["teams"] = teams
    project["members"] = members
    project["tasks"] = tasks
    project["member_breakdown"] = breakdown
    return ok(project)


@bp.post("")
@auth_required()
def create_project():
    data = get_json(request.get_json(silent=True) or {})
    name = text(data.get("project_name"), "Project name", 160, required=True)
    start = parse_date(data.get("start_date"), "Start date")
    deadline = parse_date(data.get("deadline"), "Deadline")
    if start and deadline and deadline < start:
        raise ApiError("Deadline cannot be earlier than the start date.", 422,
                       {"deadline": "Must be after the start date."})

    manager_id = parse_int(data.get("manager_id"), "Project lead")
    if g.user["role"] in ("project_lead", "manager"):
        # Leads and managers own the projects they create.
        manager_id = g.user["user_id"]
    elif g.user["role"] == "team_member":
        # Team members own what they create; a lead is assigned separately.
        manager_id = None
    if manager_id:
        manager = query_one(
            "SELECT user_id, role FROM users WHERE user_id = %s AND account_status = 'active'",
            (manager_id,),
        )
        if not manager or manager["role"] not in ("project_lead", "manager", "admin"):
            raise ApiError("Select a valid project lead.", 422,
                           {"manager_id": "Must be a project lead or manager."})

    status = parse_enum(data.get("status"), STATUSES, "Status", default="planning")

    _, project_id = execute(
        """INSERT INTO projects (project_name, description, manager_id, start_date,
                                 deadline, status, created_by)
           VALUES (%s, %s, %s, %s, %s, %s, %s)""",
        (name, text(data.get("description"), "Description"), manager_id, start,
         deadline, status, g.user["user_id"]),
    )

    team_ids = data.get("team_ids") or []
    if isinstance(team_ids, list):
        for raw in team_ids:
            try:
                tid = int(raw)
            except (TypeError, ValueError):
                continue
            if query_one("SELECT team_id FROM teams WHERE team_id = %s", (tid,)):
                execute("INSERT IGNORE INTO project_teams (project_id, team_id) VALUES (%s, %s)",
                        (project_id, tid))

    log_activity(f"Created project {name}", "project", project_id, user_id=g.user["user_id"])
    members = [row["user_id"] for row in _project_members_for_assign(project_id)]
    notify([uid for uid in members if uid != g.user["user_id"]],
           f"You were added to the project “{name}”.", f"/projects/{project_id}")
    return ok(access.get_project(project_id), "Project created successfully.", 201)


@bp.put("/<int:project_id>")
@auth_required()
def update_project(project_id: int):
    project = access.require_project_manage(g.user, project_id)
    data = get_json(request.get_json(silent=True) or {})

    name = text(data.get("project_name"), "Project name", 160, required=True)
    start = parse_date(data.get("start_date"), "Start date")
    deadline = parse_date(data.get("deadline"), "Deadline")
    if start and deadline and deadline < start:
        raise ApiError("Deadline cannot be earlier than the start date.", 422,
                       {"deadline": "Must be after the start date."})

    requested_manager = parse_int(data.get("manager_id"), "Project lead")
    manager_id = project["manager_id"]
    if g.user["role"] in ("admin", "manager"):
        manager_id = requested_manager or manager_id
    elif g.user["role"] == "project_lead" and requested_manager and requested_manager != g.user["user_id"]:
        raise ApiError("Project leads cannot reassign ownership of their projects.", 403)
    status = parse_enum(data.get("status"), STATUSES, "Status", default=project["status"])

    execute(
        """UPDATE projects SET project_name = %s, description = %s, manager_id = %s,
                  start_date = %s, deadline = %s, status = %s WHERE project_id = %s""",
        (name, text(data.get("description"), "Description"), manager_id, start, deadline,
         status, project_id),
    )

    if isinstance(data.get("team_ids"), list):
        execute("DELETE FROM project_teams WHERE project_id = %s", (project_id,))
        for raw in data["team_ids"]:
            try:
                tid = int(raw)
            except (TypeError, ValueError):
                continue
            if query_one("SELECT team_id FROM teams WHERE team_id = %s", (tid,)):
                execute("INSERT IGNORE INTO project_teams (project_id, team_id) VALUES (%s, %s)",
                        (project_id, tid))

    log_activity(f"Updated project {name}", "project", project_id, user_id=g.user["user_id"])
    return ok(access.get_project(project_id), "Project updated.")

@bp.delete("/<int:project_id>")
@auth_required()
def delete_project(project_id: int):
    project = access.require_project_manage(g.user, project_id)
    execute("DELETE FROM projects WHERE project_id = %s", (project_id,))
    log_activity(f"Deleted project {project['project_name']}", "project", project_id,
                 user_id=g.user["user_id"])
    return ok(message="Project and its tasks were deleted.")


@bp.get("/<int:project_id>/members")
@auth_required()
def project_members(project_id: int):
    access.require_project_view(g.user, project_id)
    return ok(_project_members_for_assign(project_id))
