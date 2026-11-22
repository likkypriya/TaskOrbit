"""Task management: CRUD, assignment, status workflow and history."""
from datetime import date

from flask import Blueprint, g, request

from database import execute, query_all, query_batch, query_one
from middleware.auth import auth_required
from services import access
from services.activity import log_activity, notify
from utils import (
    ApiError, get_json, ok, pagination_args, parse_date, parse_enum, parse_int, text,
)

bp = Blueprint("tasks", __name__, url_prefix="/api/tasks")

STATUSES = ("To Do", "In Progress", "Under Review", "Completed")
PRIORITIES = ("High", "Medium", "Low")

SORTS = {
    "newest": "t.created_at DESC",
    "deadline": "t.deadline IS NULL, t.deadline ASC",
    "priority": "FIELD(t.priority, 'High', 'Medium', 'Low'), t.deadline IS NULL, t.deadline ASC",
    "status": "FIELD(t.status, 'To Do', 'In Progress', 'Under Review', 'Completed')",
    "title": "t.title ASC",
    "updated": "t.updated_at DESC",
}


def _validate_assignee(project_id: int, assigned_to):
    if not assigned_to:
        return None
    user = query_one(
        "SELECT user_id, name, account_status FROM users WHERE user_id = %s", (assigned_to,)
    )
    if not user:
        raise ApiError("Assigned user not found.", 422, {"assigned_to": "Unknown user."})
    if user["account_status"] != "active":
        raise ApiError("Cannot assign tasks to a deactivated user.", 422,
                       {"assigned_to": "User is inactive."})
    member_ids = {row["user_id"] for row in _project_member_ids(project_id)}
    if assigned_to not in member_ids:
        raise ApiError(
            "Tasks can only be assigned to members of the project's teams.", 422,
            {"assigned_to": "User is not part of this project."},
        )
    return user


def _project_member_ids(project_id: int):
    return query_all(
        """SELECT DISTINCT u.user_id FROM users u
             JOIN team_members tm ON tm.user_id = u.user_id
             JOIN project_teams pt ON pt.team_id = tm.team_id
            WHERE pt.project_id = %s
           UNION
           SELECT manager_id AS user_id FROM projects WHERE project_id = %s
           UNION
           SELECT created_by AS user_id FROM projects WHERE project_id = %s""",
        (project_id, project_id, project_id),
    )


@bp.get("")
@auth_required()
def list_tasks():
    args = request.args
    search = (args.get("search") or "").strip()
    status = args.get("status") or ""
    priority = args.get("priority") or ""
    project_id = args.get("project_id")
    assigned_to = args.get("assigned_to")
    overdue = args.get("overdue") in ("1", "true")
    due_soon = args.get("due_soon") in ("1", "true")
    sort = args.get("sort") or "deadline"
    page, per_page, offset = pagination_args(args)

    scope, params = access.task_scope(g.user)
    where, where_params = [f"({scope})"], list(params)

    if search:
        where.append("(t.title LIKE %s OR t.description LIKE %s OR p.project_name LIKE %s)")
        like = f"%{search}%"
        where_params += [like, like, like]
    if status in STATUSES:
        where.append("t.status = %s")
        where_params.append(status)
    if priority in PRIORITIES:
        where.append("t.priority = %s")
        where_params.append(priority)
    if project_id:
        try:
            where.append("t.project_id = %s")
            where_params.append(int(project_id))
        except (TypeError, ValueError):
            pass
    if assigned_to:
        try:
            where.append("t.assigned_to = %s")
            where_params.append(int(assigned_to))
        except (TypeError, ValueError):
            pass
    if overdue:
        where.append("t.deadline IS NOT NULL AND t.deadline < CURDATE() AND t.status <> 'Completed'")
    if due_soon:
        where.append("t.deadline BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 7 DAY) "
                     "AND t.status <> 'Completed'")

    clause = " AND ".join(where)
    total = query_one(
        f"SELECT COUNT(*) AS total FROM tasks t JOIN projects p ON p.project_id = t.project_id "
        f"WHERE {clause}", where_params
    )["total"]
    rows = query_all(
        f"""{access.TASK_SELECT} WHERE {clause}
            ORDER BY {SORTS.get(sort, SORTS['deadline'])} LIMIT %s OFFSET %s""",
        where_params + [per_page, offset],
    )
    return ok({"items": rows, "total": total, "page": page, "per_page": per_page})


@bp.get("/<int:task_id>")
@auth_required()
def get_task(task_id: int):
    task = access.require_task_view(g.user, task_id)
    task["can_edit"] = (
        g.user["role"] in ("admin", "manager")
        or task["manager_id"] == g.user["user_id"]
        or task["project_created_by"] == g.user["user_id"]
    )
    task["can_update_status"] = (
        task["can_edit"] or task["assigned_to"] == g.user["user_id"]
    )
    task["project_members"] = query_all(
        """SELECT u.user_id, u.name FROM users u
             JOIN team_members tm ON tm.user_id = u.user_id
             JOIN project_teams pt ON pt.team_id = tm.team_id
            WHERE pt.project_id = %s AND u.account_status = 'active'
            GROUP BY u.user_id, u.name
           UNION
           SELECT u.user_id, u.name FROM projects p
             JOIN users u ON u.user_id IN (p.manager_id, p.created_by)
            WHERE p.project_id = %s AND u.account_status = 'active'
           ORDER BY name""",
        (task["project_id"], task["project_id"]),
    )
    return ok(task)


@bp.get("/details")
@auth_required()
def task_details():
    """Everything a task drawer shows, for several tasks, in one round trip.

    The drawer used to fetch the task, its comments, files and history as four
    separate requests. This returns the same shape for up to 25 visible tasks so
    the list page can load them ahead of a click.
    """
    raw = (request.args.get("ids") or "").strip()
    ids = []
    for chunk in raw.split(","):
        chunk = chunk.strip()
        if chunk.isdigit():
            ids.append(int(chunk))
    ids = list(dict.fromkeys(ids))[:25]
    if not ids:
        raise ApiError("Provide at least one task id.", 422)

    scope, scope_params = access.task_view_scope(g.user)
    placeholders = ", ".join(["%s"] * len(ids))
    visible = query_all(
        f"""SELECT t.task_id FROM tasks t
              JOIN projects p ON p.project_id = t.project_id
             WHERE t.task_id IN ({placeholders}) AND ({scope})""",
        ids + scope_params,
    )
    allowed = [row["task_id"] for row in visible]
    if not allowed:
        return ok([])

    ph = ", ".join(["%s"] * len(allowed))
    tasks, comments, files, history = query_batch([
        (f"{access.TASK_SELECT} WHERE t.task_id IN ({ph})", allowed),
        (
            f"""SELECT c.comment_id, c.task_id, c.comment_text, c.created_at,
                       u.name AS user_name
                  FROM comments c LEFT JOIN users u ON u.user_id = c.user_id
                 WHERE c.task_id IN ({ph}) ORDER BY c.created_at ASC""",
            allowed,
        ),
        (
            f"""SELECT a.attachment_id, a.task_id, a.file_name, a.file_size,
                       a.file_type, a.uploaded_at, u.name AS uploaded_by_name
                  FROM attachments a LEFT JOIN users u ON u.user_id = a.uploaded_by
                 WHERE a.task_id IN ({ph}) ORDER BY a.uploaded_at DESC""",
            allowed,
        ),
        (
            f"""SELECT al.activity_id, al.task_id, al.action, al.created_at,
                       u.name AS user_name
                  FROM (SELECT activity_id, entity_id AS task_id, action, created_at, user_id
                          FROM activity_logs
                         WHERE entity_type = 'task' AND entity_id IN ({ph})) al
                  LEFT JOIN users u ON u.user_id = al.user_id
                 ORDER BY al.created_at DESC LIMIT 200""",
            allowed,
        ),
    ])

    by_task = {row["task_id"]: row for row in tasks}
    payload = []
    for task_id in allowed:
        task = by_task.get(task_id)
        if not task:
            continue
        task["can_edit"] = (
            g.user["role"] == "admin"
            or g.user["role"] == "manager"
            or task["manager_id"] == g.user["user_id"]
            or task["project_created_by"] == g.user["user_id"]
        )
        task["can_update_status"] = (
            task["can_edit"] or task["assigned_to"] == g.user["user_id"]
        )
        payload.append({
            "task": task,
            "comments": [row for row in comments if row["task_id"] == task_id],
            "attachments": [row for row in files if row["task_id"] == task_id],
            "history": [row for row in history if row["task_id"] == task_id][:50],
        })
    return ok(payload)


@bp.get("/<int:task_id>/history")
@auth_required()
def task_history(task_id: int):
    access.require_task_view(g.user, task_id)
    rows = query_all(
        """SELECT al.activity_id, al.action, al.created_at, u.name AS user_name
             FROM activity_logs al LEFT JOIN users u ON u.user_id = al.user_id
            WHERE al.entity_type = 'task' AND al.entity_id = %s
            ORDER BY al.created_at DESC LIMIT 50""",
        (task_id,),
    )
    return ok(rows)


@bp.post("")
@auth_required()
def create_task():
    data = get_json(request.get_json(silent=True) or {})
    project_id = parse_int(data.get("project_id"), "Project", required=True)
    project = access.require_project_view(g.user, project_id)
    if g.user["role"] == "project_lead" and project["manager_id"] != g.user["user_id"]:
        raise ApiError("You can only add tasks to your own projects.", 403)

    title = text(data.get("title"), "Task title", 200, required=True)
    priority = parse_enum(data.get("priority"), PRIORITIES, "Priority", default="Medium")
    status = parse_enum(data.get("status"), STATUSES, "Status", default="To Do")
    start = parse_date(data.get("start_date"), "Start date")
    deadline = parse_date(data.get("deadline"), "Deadline")
    if start and deadline and deadline < start:
        raise ApiError("Deadline cannot be earlier than the start date.", 422,
                       {"deadline": "Must be after the start date."})

    assigned_to = parse_int(data.get("assigned_to"), "Assignee")
    assignee = _validate_assignee(project_id, assigned_to)

    _, task_id = execute(
        """INSERT INTO tasks (project_id, assigned_to, created_by, title, description,
                              priority, status, start_date, deadline, completed_at)
           VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
        (project_id, assigned_to if assignee else None, g.user["user_id"], title,
         text(data.get("description"), "Description"), priority, status, start, deadline,
         date.today() if status == "Completed" else None),
    )

    log_activity(f"Created task “{title}”", "task", task_id, user_id=g.user["user_id"])
    if assignee and assignee["user_id"] != g.user["user_id"]:
        notify([assignee["user_id"]],
               f"You were assigned “{title}” in project “{project['project_name']}”.",
               f"/tasks?task={task_id}")
    return ok(access.get_task(task_id), "Task created successfully.", 201)


@bp.put("/<int:task_id>")
@auth_required()
def update_task(task_id: int):
    task = access.require_task_manage(g.user, task_id)
    data = get_json(request.get_json(silent=True) or {})

    title = text(data.get("title"), "Task title", 200, required=True)
    priority = parse_enum(data.get("priority"), PRIORITIES, "Priority", default=task["priority"])
    status = parse_enum(data.get("status"), STATUSES, "Status", default=task["status"])
    start = parse_date(data.get("start_date"), "Start date")
    deadline = parse_date(data.get("deadline"), "Deadline")
    if start and deadline and deadline < start:
        raise ApiError("Deadline cannot be earlier than the start date.", 422,
                       {"deadline": "Must be after the start date."})

    assigned_to = parse_int(data.get("assigned_to"), "Assignee") if "assigned_to" in data else task["assigned_to"]
    previous_assignee = task["assigned_to"]
    assignee = _validate_assignee(task["project_id"], assigned_to)

    completed_at = task["completed_at"]
    if status == "Completed" and task["status"] != "Completed":
        completed_at = date.today()
    elif status != "Completed":
        completed_at = None

    execute(
        """UPDATE tasks SET title = %s, description = %s, priority = %s, status = %s,
                  start_date = %s, deadline = %s, assigned_to = %s, completed_at = %s
            WHERE task_id = %s""",
        (title, text(data.get("description"), "Description"), priority, status, start,
         deadline, assigned_to if assignee else None, completed_at, task_id),
    )

    changes = []
    if status != task["status"]:
        changes.append(f"status {task['status']} → {status}")
    if assigned_to != previous_assignee and assignee:
        changes.append(f"assigned to {assignee['name']}")
        notify([assignee["user_id"]],
               f"You were assigned “{title}”.", f"/tasks?task={task_id}")
    log_activity(f"Updated task “{title}”" + (f" ({', '.join(changes)})" if changes else ""),
                 "task", task_id, user_id=g.user["user_id"])
    return ok(access.get_task(task_id), "Task updated.")


@bp.patch("/<int:task_id>/status")
@auth_required()
def update_status(task_id: int):
    task = access.require_task_owner(g.user, task_id)
    data = get_json(request.get_json(silent=True) or {})
    status = parse_enum(data.get("status"), STATUSES, "Status")

    completed_at = task["completed_at"]
    if status == "Completed" and task["status"] != "Completed":
        completed_at = date.today()
    elif status != "Completed":
        completed_at = None

    execute("UPDATE tasks SET status = %s, completed_at = %s WHERE task_id = %s",
            (status, completed_at, task_id))
    log_activity(f"Moved “{task['title']}” to {status}", "task", task_id,
                 user_id=g.user["user_id"])
    if task["manager_id"] and task["manager_id"] != g.user["user_id"]:
        notify([task["manager_id"]],
               f"{g.user['name']} set “{task['title']}” to {status}.",
               f"/tasks?task={task_id}")
    return ok(access.get_task(task_id), f"Task moved to {status}.")


@bp.delete("/<int:task_id>")
@auth_required()
def delete_task(task_id: int):
    task = access.require_task_manage(g.user, task_id)
    execute("DELETE FROM tasks WHERE task_id = %s", (task_id,))
    log_activity(f"Deleted task “{task['title']}”", "task", task_id, user_id=g.user["user_id"])
    return ok(message="Task deleted.")
