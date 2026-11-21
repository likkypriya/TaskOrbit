"""Task comments."""
from flask import Blueprint, g, request

from database import execute, query_all, query_one
from middleware.auth import auth_required
from services import access
from services.activity import log_activity, notify
from utils import ApiError, get_json, ok, text

bp = Blueprint("comments", __name__, url_prefix="/api")


def _comment(comment_id: int):
    return query_one(
        """SELECT c.comment_id, c.task_id, c.user_id, c.comment_text, c.created_at,
                  u.name AS user_name, u.role AS user_role
             FROM comments c LEFT JOIN users u ON u.user_id = c.user_id
            WHERE c.comment_id = %s""",
        (comment_id,),
    )


@bp.get("/tasks/<int:task_id>/comments")
@auth_required()
def list_comments(task_id: int):
    access.require_task_view(g.user, task_id)
    rows = query_all(
        """SELECT c.comment_id, c.task_id, c.user_id, c.comment_text, c.created_at,
                  u.name AS user_name, u.role AS user_role
             FROM comments c LEFT JOIN users u ON u.user_id = c.user_id
            WHERE c.task_id = %s ORDER BY c.created_at ASC""",
        (task_id,),
    )
    return ok(rows)


@bp.post("/tasks/<int:task_id>/comments")
@auth_required()
def add_comment(task_id: int):
    task = access.require_task_owner(g.user, task_id)
    data = get_json(request.get_json(silent=True) or {})
    body = text(data.get("comment_text"), "Comment", 5000, required=True)

    _, comment_id = execute(
        "INSERT INTO comments (task_id, user_id, comment_text) VALUES (%s, %s, %s)",
        (task_id, g.user["user_id"], body),
    )
    log_activity(f"Commented on “{task['title']}”", "task", task_id, user_id=g.user["user_id"])

    recipients = {task["assigned_to"], task["manager_id"]}
    recipients.discard(g.user["user_id"])
    notify([uid for uid in recipients if uid],
           f"{g.user['name']} commented on “{task['title']}”.",
           f"/tasks?task={task_id}")
    return ok(_comment(comment_id), "Comment added.", 201)


@bp.delete("/comments/<int:comment_id>")
@auth_required()
def delete_comment(comment_id: int):
    comment = _comment(comment_id)
    if not comment:
        raise ApiError("Comment not found.", 404)
    access.require_task_view(g.user, comment["task_id"])
    if comment["user_id"] != g.user["user_id"] and g.user["role"] not in ("admin", "project_lead"):
        raise ApiError("You can only delete your own comments.", 403)
    execute("DELETE FROM comments WHERE comment_id = %s", (comment_id,))
    log_activity("Deleted a comment", "comment", comment_id, user_id=g.user["user_id"])
    return ok(message="Comment deleted.")
