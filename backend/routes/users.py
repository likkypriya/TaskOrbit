"""User management (administrator only)."""
from flask import Blueprint, g, request
from werkzeug.security import generate_password_hash

from database import execute, query_all, query_one
from middleware.auth import auth_required
from services.activity import log_activity
from utils import (
    ApiError, get_json, ok, pagination_args, parse_enum, text,
)

bp = Blueprint("users", __name__, url_prefix="/api/users")

ROLES = ("admin", "manager", "project_lead", "team_member")
STATUSES = ("active", "inactive")

USER_LIST_SQL = """
SELECT u.user_id, u.name, u.email, u.role, u.account_status, u.job_title,
       u.phone, u.created_at,
       (SELECT GROUP_CONCAT(t.team_name SEPARATOR ', ')
          FROM team_members tm JOIN teams t ON t.team_id = tm.team_id
         WHERE tm.user_id = u.user_id) AS team_names,
       (SELECT COUNT(*) FROM tasks tk WHERE tk.assigned_to = u.user_id) AS task_count,
       (SELECT COUNT(*) FROM tasks tk WHERE tk.assigned_to = u.user_id
          AND tk.status = 'Completed') AS completed_tasks
FROM users u
"""


def _get_user_or_404(user_id: int) -> dict:
    user = query_one("SELECT * FROM users WHERE user_id = %s", (user_id,))
    if not user:
        raise ApiError("User not found.", 404)
    return user


def _validate_email(email: str, exclude_id: int | None = None):
    email = email.lower()
    if "@" not in email or "." not in email.split("@")[-1]:
        raise ApiError("Enter a valid email address.", 422, {"email": "Invalid email address."})
    params = [email]
    sql = "SELECT user_id FROM users WHERE email = %s"
    if exclude_id:
        sql += " AND user_id <> %s"
        params.append(exclude_id)
    if query_one(sql, params):
        raise ApiError("That email is already in use.", 409, {"email": "Email already registered."})
    return email


@bp.get("")
@auth_required("admin")
def list_users():
    search = (request.args.get("search") or "").strip()
    role = request.args.get("role") or ""
    status = request.args.get("status") or ""
    sort = request.args.get("sort") or "newest"
    page, per_page, offset = pagination_args(request.args)

    where, params = ["1 = 1"], []
    if search:
        where.append("(u.name LIKE %s OR u.email LIKE %s OR u.job_title LIKE %s)")
        like = f"%{search}%"
        params += [like, like, like]
    if role in ROLES:
        where.append("u.role = %s")
        params.append(role)
    if status in STATUSES:
        where.append("u.account_status = %s")
        params.append(status)

    order = {
        "newest": "u.created_at DESC",
        "oldest": "u.created_at ASC",
        "name": "u.name ASC",
        "role": "u.role ASC, u.name ASC",
    }.get(sort, "u.created_at DESC")

    clause = " AND ".join(where)
    total = query_one(f"SELECT COUNT(*) AS total FROM users u WHERE {clause}", params)["total"]
    rows = query_all(
        f"{USER_LIST_SQL} WHERE {clause} ORDER BY {order} LIMIT %s OFFSET %s",
        params + [per_page, offset],
    )
    summary = query_one(
        """SELECT COUNT(*) AS total_users,
                  SUM(role = 'admin') AS admins,
                  SUM(role = 'manager') AS oversight_managers,
                  SUM(role = 'project_lead') AS managers,
                  SUM(role = 'team_member') AS members,
                  SUM(account_status = 'active') AS active_users,
                  SUM(account_status = 'inactive') AS inactive_users
             FROM users"""
    ) or {}
    return ok({"items": rows, "total": total, "page": page, "per_page": per_page,
               "summary": {k: int(v or 0) for k, v in summary.items()}})


@bp.get("/options")
@auth_required("admin", "manager", "project_lead")
def user_options():
    """Lightweight list used by assignment dropdowns."""
    rows = query_all(
        """SELECT user_id, name, email, role, job_title
             FROM users WHERE account_status = 'active' ORDER BY name"""
    )
    return ok(rows)


@bp.get("/<int:user_id>")
@auth_required("admin")
def get_user(user_id: int):
    user = query_one(f"{USER_LIST_SQL} WHERE u.user_id = %s", (user_id,))
    if not user:
        raise ApiError("User not found.", 404)
    user["teams"] = query_all(
        """SELECT t.team_id, t.team_name FROM team_members tm
             JOIN teams t ON t.team_id = tm.team_id WHERE tm.user_id = %s""",
        (user_id,),
    )
    user["recent_activity"] = query_all(
        """SELECT activity_id, action, entity_type, entity_id, created_at
             FROM activity_logs WHERE user_id = %s ORDER BY created_at DESC LIMIT 10""",
        (user_id,),
    )
    return ok(user)


@bp.post("")
@auth_required("admin")
def create_user():
    data = get_json(request.get_json(silent=True) or {})
    name = text(data.get("name"), "Full name", 120, required=True)
    email = _validate_email(text(data.get("email"), "Email", 190, required=True) or "")
    password = str(data.get("password") or "")
    if len(password) < 8:
        raise ApiError("Password must be at least 8 characters.", 422,
                       {"password": "Minimum 8 characters."})
    role = parse_enum(data.get("role"), ROLES, "Role", default="team_member")
    status = parse_enum(data.get("account_status"), STATUSES, "Account status", default="active")

    _, user_id = execute(
        """INSERT INTO users (name, email, password_hash, role, account_status, job_title, phone)
           VALUES (%s, %s, %s, %s, %s, %s, %s)""",
        (
            name, email, generate_password_hash(password), role, status,
            text(data.get("job_title"), "Job title", 120),
            text(data.get("phone"), "Phone", 40),
        ),
    )
    log_activity(f"Created user {name}", "user", user_id, user_id=g.user["user_id"])
    return ok(query_one(f"{USER_LIST_SQL} WHERE u.user_id = %s", (user_id,)),
              "User created successfully.", 201)


@bp.put("/<int:user_id>")
@auth_required("admin")
def update_user(user_id: int):
    user = _get_user_or_404(user_id)
    data = get_json(request.get_json(silent=True) or {})

    name = text(data.get("name"), "Full name", 120, required=True)
    email = _validate_email(text(data.get("email"), "Email", 190, required=True) or "", user_id)
    role = parse_enum(data.get("role"), ROLES, "Role", default=user["role"])
    status = parse_enum(data.get("account_status"), STATUSES, "Account status",
                        default=user["account_status"])

    if user_id == g.user["user_id"] and role != "admin":
        raise ApiError("You cannot remove your own administrator role.", 422, {"role": "Not allowed."})
    if user_id == g.user["user_id"] and status != "active":
        raise ApiError("You cannot deactivate your own account.", 422, {"account_status": "Not allowed."})

    execute(
        """UPDATE users SET name = %s, email = %s, role = %s, account_status = %s,
                  job_title = %s, phone = %s WHERE user_id = %s""",
        (name, email, role, status, text(data.get("job_title"), "Job title", 120),
         text(data.get("phone"), "Phone", 40), user_id),
    )

    updated = _get_user_or_404(user_id)
    if status != "active":
        # Team leadership is independent of account role, but it does require an
        # active account, so deactivating a user drops the teams they lead.
        execute("UPDATE teams SET lead_id = NULL WHERE lead_id = %s", (user_id,))

    log_activity(f"Updated user {updated['name']}", "user", user_id, user_id=g.user["user_id"])
    return ok(query_one(f"{USER_LIST_SQL} WHERE u.user_id = %s", (user_id,)), "User updated.")


@bp.patch("/<int:user_id>/status")
@auth_required("admin")
def toggle_status(user_id: int):
    user = _get_user_or_404(user_id)
    if user_id == g.user["user_id"]:
        raise ApiError("You cannot change your own account status.", 422)
    new_status = "inactive" if user["account_status"] == "active" else "active"
    execute("UPDATE users SET account_status = %s WHERE user_id = %s", (new_status, user_id))
    if new_status == "inactive":
        execute("UPDATE teams SET lead_id = NULL WHERE lead_id = %s", (user_id,))
    log_activity(f"Set {user['name']} to {new_status}", "user", user_id, user_id=g.user["user_id"])
    return ok({"account_status": new_status}, f"{user['name']} is now {new_status}.")


@bp.put("/<int:user_id>/password")
@auth_required("admin")
def reset_password(user_id: int):
    user = _get_user_or_404(user_id)
    data = get_json(request.get_json(silent=True) or {})
    password = str(data.get("password") or "")
    if len(password) < 8:
        raise ApiError("Password must be at least 8 characters.", 422,
                       {"password": "Minimum 8 characters."})
    execute("UPDATE users SET password_hash = %s WHERE user_id = %s",
            (generate_password_hash(password), user_id))
    log_activity(f"Reset password for {user['name']}", "user", user_id, user_id=g.user["user_id"])
    return ok(message="Password reset successfully.")


@bp.delete("/<int:user_id>")
@auth_required("admin")
def delete_user(user_id: int):
    user = _get_user_or_404(user_id)
    if user_id == g.user["user_id"]:
        raise ApiError("You cannot delete your own account.", 422)

    references = query_one(
        """SELECT
             (SELECT COUNT(*) FROM tasks WHERE assigned_to = %s OR created_by = %s) AS tasks,
             (SELECT COUNT(*) FROM projects WHERE manager_id = %s) AS projects,
             (SELECT COUNT(*) FROM comments WHERE user_id = %s) AS comments,
             (SELECT COUNT(*) FROM attachments WHERE uploaded_by = %s) AS attachments""",
        (user_id, user_id, user_id, user_id, user_id),
    ) or {}
    has_history = any(int(v or 0) > 0 for v in references.values())

    if has_history:
        execute("UPDATE users SET account_status = 'inactive' WHERE user_id = %s", (user_id,))
        execute("DELETE FROM team_members WHERE user_id = %s", (user_id,))
        execute("UPDATE teams SET lead_id = NULL WHERE lead_id = %s", (user_id,))
        log_activity(f"Deactivated user {user['name']} (history retained)", "user", user_id,
                     user_id=g.user["user_id"])
        return ok(message=f"{user['name']} had project history, so the account was deactivated instead of deleted.")

    execute("DELETE FROM users WHERE user_id = %s", (user_id,))
    log_activity(f"Deleted user {user['name']}", "user", user_id, user_id=g.user["user_id"])
    return ok(message="User deleted.")
