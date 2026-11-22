"""JWT authentication and role-based authorization."""
from datetime import datetime, timedelta, timezone
from functools import wraps

import jwt
from flask import g, request

from config.settings import config
from database import query_one
from utils import ApiError

ROLES = ("admin", "manager", "project_lead", "team_member")

# Roles that can see and act on the whole workspace.
OVERSIGHT_ROLES = ("admin", "manager")

PUBLIC_USER_FIELDS = (
    "user_id, name, email, role, account_status, job_title, phone, created_at"
)


def create_token(user: dict) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user["user_id"]),
        "role": user["role"],
        "name": user["name"],
        "iat": now,
        "exp": now + timedelta(hours=config.JWT_EXPIRES_HOURS),
    }
    return jwt.encode(payload, config.SECRET_KEY, algorithm="HS256")


def _token_from_request():
    header = request.headers.get("Authorization", "")
    if header.startswith("Bearer "):
        return header[7:].strip()
    return None


def load_user_from_token(token: str) -> dict:
    try:
        payload = jwt.decode(token, config.SECRET_KEY, algorithms=["HS256"])
    except jwt.ExpiredSignatureError:
        raise ApiError("Your session has expired. Please sign in again.", 401)
    except jwt.InvalidTokenError:
        raise ApiError("Invalid authentication token.", 401)

    user = query_one(
        f"SELECT {PUBLIC_USER_FIELDS}, password_hash FROM users WHERE user_id = %s",
        (payload.get("sub"),),
    )
    if not user:
        raise ApiError("Account no longer exists.", 401)
    if user["account_status"] != "active":
        raise ApiError("Your account is deactivated. Contact an administrator.", 403)
    return user


def auth_required(*allowed_roles):
    """Protect a route; optionally restrict it to specific roles."""

    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            token = _token_from_request()
            if not token:
                raise ApiError("Authentication required. Please sign in.", 401)
            user = load_user_from_token(token)
            if allowed_roles and user["role"] not in allowed_roles:
                raise ApiError(
                    "You do not have permission to perform this action.", 403
                )
            g.user = user
            return fn(*args, **kwargs)

        return wrapper

    return decorator


def current_user() -> dict:
    if not getattr(g, "user", None):
        raise ApiError("Authentication required. Please sign in.", 401)
    return g.user


def is_admin(user: dict | None = None) -> bool:
    return (user or current_user())["role"] == "admin"


def is_manager(user: dict | None = None) -> bool:
    """A programme manager: whole workspace, but no user administration."""
    return (user or current_user())["role"] == "manager"


def is_project_lead(user: dict | None = None) -> bool:
    return (user or current_user())["role"] == "project_lead"
