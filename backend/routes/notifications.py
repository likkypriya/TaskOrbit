"""Notifications for the signed-in user."""
from flask import Blueprint, g, request

from database import execute, query_all, query_one
from middleware.auth import auth_required
from utils import ApiError, ok, pagination_args

bp = Blueprint("notifications", __name__, url_prefix="/api/notifications")


@bp.get("")
@auth_required()
def list_notifications():
    unread_only = request.args.get("unread_only") in ("1", "true")
    limit_arg = request.args.get("limit")
    try:
        limit = min(max(1, int(limit_arg)), 100)
    except (TypeError, ValueError):
        limit = 50

    where = "user_id = %s"
    params = [g.user["user_id"]]
    if unread_only:
        where += " AND is_read = 0"

    rows = query_all(
        f"""SELECT notification_id, message, link, is_read, created_at
              FROM notifications WHERE {where}
             ORDER BY created_at DESC LIMIT {limit}""",
        params,
    )
    unread = query_one(
        "SELECT COUNT(*) AS n FROM notifications WHERE user_id = %s AND is_read = 0",
        (g.user["user_id"],),
    )["n"]
    return ok({"items": rows, "unread": unread})


@bp.patch("/<int:notification_id>/read")
@auth_required()
def mark_read(notification_id: int):
    row = query_one(
        "SELECT notification_id FROM notifications WHERE notification_id = %s AND user_id = %s",
        (notification_id, g.user["user_id"]),
    )
    if not row:
        raise ApiError("Notification not found.", 404)
    execute("UPDATE notifications SET is_read = 1 WHERE notification_id = %s", (notification_id,))
    return ok(message="Notification marked as read.")


@bp.patch("/read-all")
@auth_required()
def mark_all_read():
    execute("UPDATE notifications SET is_read = 1 WHERE user_id = %s AND is_read = 0",
            (g.user["user_id"],))
    return ok(message="All notifications marked as read.")


@bp.delete("/<int:notification_id>")
@auth_required()
def delete_notification(notification_id: int):
    row = query_one(
        "SELECT notification_id FROM notifications WHERE notification_id = %s AND user_id = %s",
        (notification_id, g.user["user_id"]),
    )
    if not row:
        raise ApiError("Notification not found.", 404)
    execute("DELETE FROM notifications WHERE notification_id = %s", (notification_id,))
    return ok(message="Notification removed.")


@bp.delete("")
@auth_required()
def clear_all():
    execute("DELETE FROM notifications WHERE user_id = %s", (g.user["user_id"],))
    return ok(message="Notifications cleared.")
