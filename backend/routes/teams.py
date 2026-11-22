"""Team management."""
from flask import Blueprint, g, request

from database import execute, query_all, query_batch, query_one
from middleware.auth import auth_required
from services import access
from services.activity import log_activity, notify
from utils import ApiError, get_json, ok, parse_int, text

bp = Blueprint("teams", __name__, url_prefix="/api/teams")


def _resolve_lead(lead_id: int | None) -> int | None:
    """Any active user may lead a team, whatever their account role is."""
    if not lead_id:
        return None
    lead = query_one("SELECT user_id, name, account_status FROM users WHERE user_id = %s",
                     (lead_id,))
    if not lead:
        raise ApiError("Team lead not found.", 422, {"lead_id": "Unknown user."})
    if lead["account_status"] != "active":
        raise ApiError("Team leads must be active users.", 422,
                       {"lead_id": "Inactive accounts cannot lead a team."})
    return lead_id


def _team_with_members(team_id: int) -> dict:
    # One round trip for the team, its members, projects and per-member stats.
    rows, members, projects, stats = query_batch([
        (f"{access.TEAM_SELECT} WHERE tm.team_id = %s", (team_id,)),
        (
            """SELECT u.user_id, u.name, u.email, u.role, u.job_title, u.account_status,
                      tm.joined_at
                 FROM team_members tm JOIN users u ON u.user_id = tm.user_id
                WHERE tm.team_id = %s ORDER BY u.name""",
            (team_id,),
        ),
        (
            """SELECT p.project_id, p.project_name, p.status
                 FROM project_teams pt JOIN projects p ON p.project_id = pt.project_id
                WHERE pt.team_id = %s ORDER BY p.project_name""",
            (team_id,),
        ),
        (
            """SELECT u.user_id, u.name,
                      COUNT(t.task_id) AS total_tasks,
                      SUM(t.status = 'Completed') AS completed_tasks,
                      SUM(t.status <> 'Completed' AND t.deadline < CURDATE()) AS overdue_tasks
                 FROM team_members tm
                 JOIN users u ON u.user_id = tm.user_id
                 LEFT JOIN tasks t ON t.assigned_to = u.user_id
                WHERE tm.team_id = %s
                GROUP BY u.user_id, u.name ORDER BY u.name""",
            (team_id,),
        ),
    ])
    if not rows:
        raise ApiError("Team not found.", 404)
    team = rows[0]
    team["members"] = members
    team["projects"] = projects
    team["member_stats"] = stats
    return team


@bp.get("")
@auth_required()
def list_teams():
    search = (request.args.get("search") or "").strip()
    scope, params = access.team_scope(g.user)
    where, where_params = [scope], list(params)
    if search:
        where.append("(tm.team_name LIKE %s OR tm.description LIKE %s)")
        like = f"%{search}%"
        where_params += [like, like]

    clause = " AND ".join(where)
    # Members cannot be batched with the team list (the id list is not known
    # yet), but the two round trips still share the request's connection.
    teams = query_all(
        f"{access.TEAM_SELECT} WHERE {clause} ORDER BY tm.team_name",
        where_params,
    )
    if teams:
        ids = [t["team_id"] for t in teams]
        placeholders = ", ".join(["%s"] * len(ids))
        members = query_all(
            f"""SELECT tm.team_id, u.user_id, u.name, u.email, u.role, u.job_title
                  FROM team_members tm JOIN users u ON u.user_id = tm.user_id
                 WHERE tm.team_id IN ({placeholders}) ORDER BY u.name""",
            ids,
        )
        by_team: dict[int, list] = {}
        for member in members:
            by_team.setdefault(member["team_id"], []).append(member)
        for team in teams:
            team["members"] = by_team.get(team["team_id"], [])
    return ok(teams)


@bp.get("/<int:team_id>")
@auth_required()
def get_team(team_id: int):
    scope, params = access.team_scope(g.user)
    allowed = query_one(
        f"{access.TEAM_SELECT} WHERE tm.team_id = %s AND ({scope})", [team_id] + params
    )
    if not allowed:
        raise ApiError("Team not found or you do not have access to it.", 404)
    return ok(_team_with_members(team_id))


@bp.post("")
@auth_required("admin", "manager")
def create_team():
    data = get_json(request.get_json(silent=True) or {})
    name = text(data.get("team_name"), "Team name", 120, required=True)
    if query_one("SELECT team_id FROM teams WHERE team_name = %s", (name,)):
        raise ApiError("A team with that name already exists.", 409, {"team_name": "Name already used."})

    lead_id = _resolve_lead(parse_int(data.get("lead_id"), "Team lead"))

    _, team_id = execute(
        """INSERT INTO teams (team_name, description, lead_id, created_by)
           VALUES (%s, %s, %s, %s)""",
        (name, text(data.get("description"), "Description"), lead_id, g.user["user_id"]),
    )

    member_ids = data.get("member_ids") or []
    if isinstance(member_ids, list):
        for uid in member_ids:
            try:
                execute("INSERT IGNORE INTO team_members (team_id, user_id) VALUES (%s, %s)",
                        (team_id, int(uid)))
            except (TypeError, ValueError):
                continue

    log_activity(f"Created team {name}", "team", team_id, user_id=g.user["user_id"])
    if lead_id:
        notify([lead_id], f"You were assigned as lead of the team “{name}”.", "/team")
    return ok(_team_with_members(team_id), "Team created successfully.", 201)


@bp.put("/<int:team_id>")
@auth_required("admin", "manager")
def update_team(team_id: int):
    team = access.get_team(team_id)
    if not team:
        raise ApiError("Team not found.", 404)
    data = get_json(request.get_json(silent=True) or {})
    name = text(data.get("team_name"), "Team name", 120, required=True)

    clash = query_one("SELECT team_id FROM teams WHERE team_name = %s AND team_id <> %s",
                      (name, team_id))
    if clash:
        raise ApiError("A team with that name already exists.", 409, {"team_name": "Name already used."})

    lead_id = _resolve_lead(parse_int(data.get("lead_id"), "Team lead"))
    execute(
        "UPDATE teams SET team_name = %s, description = %s, lead_id = %s WHERE team_id = %s",
        (name, text(data.get("description"), "Description"), lead_id, team_id),
    )
    log_activity(f"Updated team {name}", "team", team_id, user_id=g.user["user_id"])
    return ok(_team_with_members(team_id), "Team updated.")


@bp.delete("/<int:team_id>")
@auth_required("admin", "manager")
def delete_team(team_id: int):
    team = access.get_team(team_id)
    if not team:
        raise ApiError("Team not found.", 404)
    execute("DELETE FROM teams WHERE team_id = %s", (team_id,))
    log_activity(f"Deleted team {team['team_name']}", "team", team_id, user_id=g.user["user_id"])
    return ok(message="Team deleted.")


@bp.post("/<int:team_id>/members")
@auth_required("admin", "manager")
def add_members(team_id: int):
    team = access.get_team(team_id)
    if not team:
        raise ApiError("Team not found.", 404)
    data = get_json(request.get_json(silent=True) or {})
    user_ids = data.get("user_ids")
    if not isinstance(user_ids, list) or not user_ids:
        raise ApiError("Select at least one user to add.", 422, {"user_ids": "Required."})

    added = []
    for raw in user_ids:
        try:
            uid = int(raw)
        except (TypeError, ValueError):
            continue
        user = query_one("SELECT user_id, name FROM users WHERE user_id = %s", (uid,))
        if not user:
            continue
        exists = query_one(
            "SELECT id FROM team_members WHERE team_id = %s AND user_id = %s", (team_id, uid)
        )
        if exists:
            continue
        execute("INSERT INTO team_members (team_id, user_id) VALUES (%s, %s)", (team_id, uid))
        added.append(uid)

    if added:
        log_activity(f"Added {len(added)} member(s) to team {team['team_name']}", "team", team_id,
                     user_id=g.user["user_id"])
        notify(added, f"You were added to the team “{team['team_name']}”.", "/team")
    return ok(_team_with_members(team_id), f"Added {len(added)} member(s).")


@bp.delete("/<int:team_id>/members/<int:user_id>")
@auth_required("admin", "manager")
def remove_member(team_id: int, user_id: int):
    team = access.get_team(team_id)
    if not team:
        raise ApiError("Team not found.", 404)
    execute("DELETE FROM team_members WHERE team_id = %s AND user_id = %s", (team_id, user_id))
    execute("UPDATE teams SET lead_id = NULL WHERE team_id = %s AND lead_id = %s", (team_id, user_id))
    log_activity(f"Removed a member from team {team['team_name']}", "team", team_id,
                 user_id=g.user["user_id"])
    return ok(_team_with_members(team_id), "Member removed.")
