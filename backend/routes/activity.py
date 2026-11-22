"""System activity log (administrator and manager)."""
from flask import Blueprint, request

from database import query_all, query_one
from middleware.auth import auth_required
from utils import ok, pagination_args

bp = Blueprint("activity", __name__, url_prefix="/api/activity")


@bp.get("")
@auth_required("admin", "manager")
def list_activity():
    search = (request.args.get("search") or "").strip()
    entity_type = request.args.get("entity_type") or ""
    user_id = request.args.get("user_id") or ""
    page, per_page, offset = pagination_args(request.args)

    where, params = ["1 = 1"], []
    if search:
        where.append("(al.action LIKE %s OR u.name LIKE %s)")
        like = f"%{search}%"
        params += [like, like]
    if entity_type:
        where.append("al.entity_type = %s")
        params.append(entity_type)
    if user_id:
        try:
            where.append("al.user_id = %s")
            params.append(int(user_id))
        except (TypeError, ValueError):
            pass

    clause = " AND ".join(where)
    total = query_one(
        f"""SELECT COUNT(*) AS total FROM activity_logs al
              LEFT JOIN users u ON u.user_id = al.user_id WHERE {clause}""",
        params,
    )["total"]
    rows = query_all(
        f"""SELECT al.activity_id, al.action, al.entity_type, al.entity_id, al.ip_address,
                   al.created_at, u.name AS user_name, u.role AS user_role, u.email
              FROM activity_logs al LEFT JOIN users u ON u.user_id = al.user_id
             WHERE {clause}
             ORDER BY al.created_at DESC LIMIT %s OFFSET %s""",
        params + [per_page, offset],
    )
    entity_types = query_all(
        "SELECT DISTINCT entity_type FROM activity_logs WHERE entity_type IS NOT NULL"
    )
    return ok({
        "items": rows, "total": total, "page": page, "per_page": per_page,
        "entity_types": [row["entity_type"] for row in entity_types],
    })
