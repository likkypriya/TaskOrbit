"""Authentication: login, session identity, profile and password changes."""
from flask import Blueprint, current_app, g, request
from werkzeug.security import check_password_hash, generate_password_hash

from database import execute, query_one
from middleware.auth import auth_required, create_token
from services.activity import log_activity
from utils import ApiError, get_json, ok, text

bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def _public(user: dict) -> dict:
    data = {k: v for k, v in user.items() if k != "password_hash"}
    return data


@bp.post("/login")
def login():
    data = get_json(request.get_json(silent=True) or {})
    email = text(data.get("email"), "Email", 190, required=True)
    password = str(data.get("password") or "")

    if not password:
        raise ApiError("Password is required.", 422, {"password": "This field is required."})

    user = query_one("SELECT * FROM users WHERE email = %s", (email.lower(),))
    if not user or not check_password_hash(user["password_hash"], password):
        raise ApiError("Invalid email or password.", 401)
    if user["account_status"] != "active":
        raise ApiError("Your account has been deactivated. Please contact an administrator.", 403)

    log_activity("Signed in", "auth", user["user_id"], user_id=user["user_id"])
    # The dashboard is the first screen after signing in. Building it here, on
    # the connection this request already has, saves the browser a second cold
    # round trip before the dashboard can render.
    from routes.dashboard import build_dashboard

    try:
        dashboard = build_dashboard(user)
    except Exception:  # a dashboard problem must never block signing in
        current_app.logger.exception("Dashboard payload failed during sign-in")
        dashboard = None
    return ok(
        {"token": create_token(user), "user": _public(user), "dashboard": dashboard},
        "Signed in successfully.",
    )


@bp.post("/register")
def register():
    """Public self sign-up. Every new account starts as a team member."""
    data = get_json(request.get_json(silent=True) or {})
    name = text(data.get("name"), "Full name", 120, required=True)
    email = (text(data.get("email"), "Email", 190, required=True) or "").lower()
    password = str(data.get("password") or "")

    if "@" not in email or "." not in email.split("@")[-1]:
        raise ApiError("Enter a valid email address.", 422,
                       {"email": "Invalid email address."})
    if len(password) < 8:
        raise ApiError("Password must be at least 8 characters.", 422,
                       {"password": "Minimum 8 characters."})
    if query_one("SELECT user_id FROM users WHERE email = %s", (email,)):
        raise ApiError("That email is already registered. Try signing in instead.", 409,
                       {"email": "Email already registered."})

    _, user_id = execute(
        """INSERT INTO users (name, email, password_hash, role, account_status)
           VALUES (%s, %s, %s, 'team_member', 'active')""",
        (name, email, generate_password_hash(password)),
    )
    log_activity("Created an account", "user", user_id, user_id=user_id)
    user = query_one("SELECT * FROM users WHERE user_id = %s", (user_id,))
    return ok({"token": create_token(user), "user": _public(user)},
              "Account created successfully.", 201)


@bp.get("/me")
@auth_required()
def me():
    user = g.user
    stats = query_one(
        """SELECT
             (SELECT COUNT(*) FROM notifications WHERE user_id = %s AND is_read = 0) AS unread_notifications""",
        (user["user_id"],),
    )
    payload = _public(user)
    payload.update(stats or {})
    return ok(payload)


@bp.post("/logout")
@auth_required()
def logout():
    log_activity("Signed out", "auth", g.user["user_id"], user_id=g.user["user_id"])
    return ok(message="Signed out successfully.")


@bp.put("/profile")
@auth_required()
def update_profile():
    data = get_json(request.get_json(silent=True) or {})
    user = g.user

    name = text(data.get("name"), "Full name", 120, required=True)
    email = (text(data.get("email"), "Email", 190, required=True) or "").lower()
    if "@" not in email or "." not in email.split("@")[-1]:
        raise ApiError("Enter a valid email address.", 422, {"email": "Invalid email address."})

    existing = query_one(
        "SELECT user_id FROM users WHERE email = %s AND user_id <> %s",
        (email, user["user_id"]),
    )
    if existing:
        raise ApiError("That email is already in use.", 409, {"email": "Email already registered."})

    execute(
        "UPDATE users SET name = %s, email = %s, job_title = %s, phone = %s WHERE user_id = %s",
        (
            name,
            email,
            text(data.get("job_title"), "Job title", 120),
            text(data.get("phone"), "Phone", 40),
            user["user_id"],
        ),
    )
    log_activity("Updated own profile", "user", user["user_id"], user_id=user["user_id"])
    updated = query_one("SELECT * FROM users WHERE user_id = %s", (user["user_id"],))
    return ok(_public(updated), "Profile updated.")


@bp.put("/password")
@auth_required()
def change_password():
    data = get_json(request.get_json(silent=True) or {})
    current = str(data.get("current_password") or "")
    new = str(data.get("new_password") or "")

    if not check_password_hash(g.user["password_hash"], current):
        raise ApiError("Current password is incorrect.", 422,
                       {"current_password": "Incorrect password."})
    if len(new) < 8:
        raise ApiError("New password must be at least 8 characters.", 422,
                       {"new_password": "Minimum 8 characters."})

    execute(
        "UPDATE users SET password_hash = %s WHERE user_id = %s",
        (generate_password_hash(new), g.user["user_id"]),
    )
    log_activity("Changed own password", "user", g.user["user_id"], user_id=g.user["user_id"])
    return ok(message="Password updated successfully.")
