"""Activity logging and notification creation."""
from flask import request

from database import execute


def log_activity(action: str, entity_type: str | None = None,
                 entity_id: int | None = None, user_id: int | None = None):
    try:
        ip = request.headers.get("X-Forwarded-For", request.remote_addr or "")[:60]
    except RuntimeError:  # outside request context
        ip = None
    execute(
        """INSERT INTO activity_logs (user_id, action, entity_type, entity_id, ip_address)
           VALUES (%s, %s, %s, %s, %s)""",
        (user_id, action, entity_type, entity_id, ip),
    )


def notify(user_ids, message: str, link: str | None = None):
    """Create a notification for each user id (duplicates removed, None skipped)."""
    targets = {uid for uid in user_ids if uid}
    for uid in targets:
        execute(
            "INSERT INTO notifications (user_id, message, link) VALUES (%s, %s, %s)",
            (uid, message, link),
        )
