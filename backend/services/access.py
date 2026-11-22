"""Row-level permissions shared by API routes.

Every route uses these helpers so visibility rules live in one place and are
enforced on the server, not just in the React UI.
"""
from database import query_one
from middleware.auth import OVERSIGHT_ROLES
from utils import ApiError

TASK_SELECT = """
SELECT t.task_id, t.project_id, t.title, t.description, t.priority, t.status,
       t.start_date, t.deadline, t.created_at, t.updated_at, t.completed_at,
       t.assigned_to, t.created_by,
       p.project_name, p.status AS project_status, p.manager_id, p.created_by AS project_created_by,
       a.name AS assignee_name, a.email AS assignee_email,
       c.name AS creator_name,
       CASE t.status
         WHEN 'To Do' THEN 0
         WHEN 'In Progress' THEN 40
         WHEN 'Under Review' THEN 75
         ELSE 100
       END AS progress,
       CASE WHEN t.deadline IS NOT NULL AND t.deadline < CURDATE()
                 AND t.status <> 'Completed' THEN 1 ELSE 0 END AS is_overdue,
       (SELECT COUNT(*) FROM comments cm WHERE cm.task_id = t.task_id) AS comment_count,
       (SELECT COUNT(*) FROM attachments at WHERE at.task_id = t.task_id) AS attachment_count
FROM tasks t
JOIN projects p ON p.project_id = t.project_id
LEFT JOIN users a ON a.user_id = t.assigned_to
LEFT JOIN users c ON c.user_id = t.created_by
"""

PROJECT_SELECT = """
SELECT p.project_id, p.project_name, p.description, p.manager_id, p.start_date,
       p.deadline, p.status, p.created_at, p.created_by,
       m.name AS manager_name, m.email AS manager_email,
       (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.project_id) AS task_count,
       (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.project_id
          AND t.status = 'Completed') AS completed_tasks,
       (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.project_id
          AND t.status IN ('In Progress', 'Under Review')) AS active_tasks,
       (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.project_id
          AND t.deadline IS NOT NULL AND t.deadline < CURDATE()
          AND t.status <> 'Completed') AS overdue_tasks,
       (SELECT COALESCE(ROUND(AVG(CASE t.status
            WHEN 'To Do' THEN 0 WHEN 'In Progress' THEN 40
            WHEN 'Under Review' THEN 75 ELSE 100 END)), 0)
          FROM tasks t WHERE t.project_id = p.project_id) AS progress,
       (SELECT GROUP_CONCAT(tm.team_name SEPARATOR ', ')
          FROM project_teams pt JOIN teams tm ON tm.team_id = pt.team_id
         WHERE pt.project_id = p.project_id) AS team_names,
       (SELECT GROUP_CONCAT(pt.team_id)
          FROM project_teams pt WHERE pt.project_id = p.project_id) AS team_ids
FROM projects p
LEFT JOIN users m ON m.user_id = p.manager_id
"""

TEAM_SELECT = """
SELECT tm.team_id, tm.team_name, tm.description, tm.lead_id, tm.created_at,
       l.name AS lead_name,
       (SELECT COUNT(*) FROM team_members tmb WHERE tmb.team_id = tm.team_id) AS member_count,
       (SELECT COUNT(*) FROM project_teams pt WHERE pt.team_id = tm.team_id) AS project_count
FROM teams tm
LEFT JOIN users l ON l.user_id = tm.lead_id
"""


# ---------------------------------------------------------------------
# Visibility scopes
# ---------------------------------------------------------------------
def task_scope(user: dict):
    if user["role"] in OVERSIGHT_ROLES:
        return "1 = 1", []
    if user["role"] == "project_lead":
        return "p.manager_id = %s", [user["user_id"]]
    return (
        "t.assigned_to = %s OR p.created_by = %s",
        [user["user_id"], user["user_id"]],
    )


def task_view_scope(user: dict):
    """Row scope matching ``require_task_view``.

    List views are narrower than what a member may open by id: a member can
    read any task of a project their team is attached to, so bulk detail
    lookups must use this scope or they would hide tasks the drawer accepts.
    """
    if user["role"] in OVERSIGHT_ROLES:
        return "1 = 1", []
    uid = user["user_id"]
    if user["role"] == "project_lead":
        return "p.manager_id = %s", [uid]
    return (
        """(t.assigned_to = %s OR p.created_by = %s OR EXISTS (
             SELECT 1 FROM project_teams pt
             JOIN team_members tm ON tm.team_id = pt.team_id
             WHERE pt.project_id = t.project_id AND tm.user_id = %s))""",
        [uid, uid, uid],
    )


def project_scope(user: dict):
    if user["role"] in OVERSIGHT_ROLES:
        return "1 = 1", []
    if user["role"] == "project_lead":
        return "p.manager_id = %s", [user["user_id"]]
    return (
        """p.project_id IN (
             SELECT t.project_id FROM tasks t WHERE t.assigned_to = %s
             UNION
             SELECT pt.project_id FROM project_teams pt
             JOIN team_members tm ON tm.team_id = pt.team_id
             WHERE tm.user_id = %s
           ) OR p.created_by = %s""",
        [user["user_id"], user["user_id"], user["user_id"]],
    )


def team_scope(user: dict):
    if user["role"] in OVERSIGHT_ROLES:
        return "1 = 1", []
    if user["role"] == "project_lead":
        return (
            """tm.team_id IN (
                 SELECT pt.team_id FROM project_teams pt
                 JOIN projects p ON p.project_id = pt.project_id
                 WHERE p.manager_id = %s
               ) OR tm.lead_id = %s""",
            [user["user_id"], user["user_id"]],
        )
    return (
        """tm.team_id IN (SELECT team_id FROM team_members WHERE user_id = %s)
           OR tm.lead_id = %s""",
        [user["user_id"], user["user_id"]],
    )


# ---------------------------------------------------------------------
# Fetch + assert helpers
# ---------------------------------------------------------------------
def get_project(project_id: int):
    return query_one(f"{PROJECT_SELECT} WHERE p.project_id = %s", (project_id,))


def get_task(task_id: int):
    return query_one(f"{TASK_SELECT} WHERE t.task_id = %s", (task_id,))


def get_team(team_id: int):
    return query_one(f"{TEAM_SELECT} WHERE tm.team_id = %s", (team_id,))


def require_project_view(user: dict, project_id: int) -> dict:
    project = get_project(project_id)
    if not project:
        raise ApiError("Project not found.", 404)
    if user["role"] in OVERSIGHT_ROLES:
        return project
    if user["role"] == "project_lead":
        if project["manager_id"] != user["user_id"]:
            raise ApiError("You do not have access to this project.", 403)
        return project
    if project.get("created_by") == user["user_id"]:
        return project

    belongs = query_one(
        """SELECT 1 AS ok FROM tasks WHERE project_id = %s AND assigned_to = %s
           UNION
           SELECT 1 AS ok FROM project_teams pt
           JOIN team_members tm ON tm.team_id = pt.team_id
           WHERE pt.project_id = %s AND tm.user_id = %s
           LIMIT 1""",
        (project_id, user["user_id"], project_id, user["user_id"]),
    )
    if not belongs:
        raise ApiError("You do not have access to this project.", 403)
    return project


def require_project_manage(user: dict, project_id: int) -> dict:
    project = require_project_view(user, project_id)
    if user["role"] in OVERSIGHT_ROLES:
        return project
    if user["role"] == "project_lead" and project["manager_id"] == user["user_id"]:
        return project
    if project.get("created_by") == user["user_id"]:
        return project
    raise ApiError("Only the project lead can modify this project.", 403)


def require_task_view(user: dict, task_id: int) -> dict:
    task = get_task(task_id)
    if not task:
        raise ApiError("Task not found.", 404)
    if user["role"] in OVERSIGHT_ROLES:
        return task
    if user["role"] == "project_lead":
        if task["manager_id"] != user["user_id"]:
            raise ApiError("You do not have access to this task.", 403)
        return task
    if task["assigned_to"] == user["user_id"] or task.get("project_created_by") == user["user_id"]:
        return task
    # Team members may read tasks of projects they belong to, but not edit them.
    belongs = query_one(
        """SELECT 1 AS ok FROM project_teams pt
           JOIN team_members tm ON tm.team_id = pt.team_id
           WHERE pt.project_id = %s AND tm.user_id = %s LIMIT 1""",
        (task["project_id"], user["user_id"]),
    )
    if belongs:
        return task
    raise ApiError("You do not have access to this task.", 403)


def require_task_manage(user: dict, task_id: int) -> dict:
    """Full edit/delete rights (admin, manager or the owning project lead)."""
    task = require_task_view(user, task_id)
    if user["role"] in OVERSIGHT_ROLES:
        return task
    if user["role"] == "project_lead" and task["manager_id"] == user["user_id"]:
        return task
    if task.get("project_created_by") == user["user_id"]:
        return task
    raise ApiError("Only the project lead or an admin can modify this task.", 403)


def require_task_owner(user: dict, task_id: int) -> dict:
    """Assignee-level rights (status updates, comments, attachments)."""
    task = require_task_view(user, task_id)
    if user["role"] in OVERSIGHT_ROLES:
        return task
    if user["role"] == "project_lead" and task["manager_id"] == user["user_id"]:
        return task
    if task["assigned_to"] == user["user_id"] or task.get("project_created_by") == user["user_id"]:
        return task
    raise ApiError("You can only update tasks assigned to you.", 403)


def project_member_ids(project_id: int):
    rows = query_all_members(project_id)
    return [row["user_id"] for row in rows]


def query_all_members(project_id: int):
    from database import query_all

    return query_all(
        """SELECT DISTINCT u.user_id, u.name, u.email, u.role, u.job_title
             FROM users u
             JOIN team_members tm ON tm.user_id = u.user_id
             JOIN project_teams pt ON pt.team_id = tm.team_id
            WHERE pt.project_id = %s AND u.account_status = 'active'
            ORDER BY u.name""",
        (project_id,),
    )
