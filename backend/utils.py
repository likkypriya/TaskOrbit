"""Shared helpers: JSON envelopes, validation and error types."""
from datetime import date, datetime

from flask import jsonify


class ApiError(Exception):
    """Raised anywhere in a request to produce a consistent JSON error."""

    def __init__(self, message: str, status: int = 400, errors: dict | None = None):
        super().__init__(message)
        self.message = message
        self.status = status
        self.errors = errors or {}


def ok(data=None, message: str | None = None, status: int = 200, **extra):
    payload = {"success": True}
    if message:
        payload["message"] = message
    if data is not None:
        payload["data"] = data
    payload.update(extra)
    return jsonify(payload), status


def fail(message: str, status: int = 400, errors: dict | None = None):
    payload = {"success": False, "message": message}
    if errors:
        payload["errors"] = errors
    return jsonify(payload), status


def get_json(payload) -> dict:
    if not isinstance(payload, dict):
        raise ApiError("Request body must be a JSON object.", 400)
    return payload


def require_fields(data: dict, fields: list[str]):
    missing = {
        field: "This field is required."
        for field in fields
        if data.get(field) in (None, "")
    }
    if missing:
        raise ApiError("Please fill in the required fields.", 422, missing)


def text(value, field: str, max_len: int = 0, required: bool = False) -> str | None:
    if value is None:
        if required:
            raise ApiError(f"{field} is required.", 422, {field: "This field is required."})
        return None
    value = str(value).strip()
    if not value:
        if required:
            raise ApiError(f"{field} is required.", 422, {field: "This field is required."})
        return None
    if max_len and len(value) > max_len:
        raise ApiError(
            f"{field} must be at most {max_len} characters.",
            422,
            {field: f"Maximum {max_len} characters."},
        )
    return value


def parse_date(value, field: str, required: bool = False):
    if value in (None, ""):
        if required:
            raise ApiError(f"{field} is required.", 422, {field: "This field is required."})
        return None
    try:
        return datetime.strptime(str(value)[:10], "%Y-%m-%d").date()
    except ValueError:
        raise ApiError(
            f"{field} must be a valid date (YYYY-MM-DD).",
            422,
            {field: "Use the YYYY-MM-DD format."},
        )


def parse_int(value, field: str, required: bool = False, minimum: int | None = None):
    if value in (None, ""):
        if required:
            raise ApiError(f"{field} is required.", 422, {field: "This field is required."})
        return None
    try:
        number = int(value)
    except (TypeError, ValueError):
        raise ApiError(f"{field} must be a number.", 422, {field: "Must be a number."})
    if minimum is not None and number < minimum:
        raise ApiError(f"{field} must be at least {minimum}.", 422, {field: f"Minimum {minimum}."})
    return number


def parse_enum(value, allowed, field: str, default=None):
    if value in (None, ""):
        if default is None:
            raise ApiError(f"{field} is required.", 422, {field: "This field is required."})
        return default
    value = str(value)
    if value not in allowed:
        raise ApiError(
            f"{field} must be one of: {', '.join(allowed)}.",
            422,
            {field: "Invalid option."},
        )
    return value


def iso(value):
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    return value


def to_iso_row(row: dict) -> dict:
    return {key: iso(val) for key, val in row.items()}


def pagination_args(args):
    try:
        page = max(1, int(args.get("page", 1)))
    except (TypeError, ValueError):
        page = 1
    try:
        per_page = int(args.get("per_page", 50))
    except (TypeError, ValueError):
        per_page = 50
    per_page = min(max(1, per_page), 200)
    return page, per_page, (page - 1) * per_page
