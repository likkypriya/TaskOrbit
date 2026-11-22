"""Task attachments: validated upload, listing, download and delete."""
import mimetypes
import uuid
from pathlib import Path

from flask import Blueprint, g, request, send_file
from werkzeug.utils import secure_filename

from config.settings import config
from database import execute, query_all, query_one
from middleware.auth import auth_required
from services import access
from services.activity import log_activity, notify
from utils import ApiError, ok

bp = Blueprint("attachments", __name__, url_prefix="/api")


def _attachment(attachment_id: int):
    return query_one(
        """SELECT a.attachment_id, a.task_id, a.uploaded_by, a.file_name, a.file_path,
                  a.file_size, a.file_type, a.uploaded_at, u.name AS uploaded_by_name
             FROM attachments a LEFT JOIN users u ON u.user_id = a.uploaded_by
            WHERE a.attachment_id = %s""",
        (attachment_id,),
    )


@bp.get("/tasks/<int:task_id>/attachments")
@auth_required()
def list_attachments(task_id: int):
    access.require_task_view(g.user, task_id)
    rows = query_all(
        """SELECT a.attachment_id, a.task_id, a.uploaded_by, a.file_name, a.file_size,
                  a.file_type, a.uploaded_at, u.name AS uploaded_by_name
             FROM attachments a LEFT JOIN users u ON u.user_id = a.uploaded_by
            WHERE a.task_id = %s ORDER BY a.uploaded_at DESC""",
        (task_id,),
    )
    return ok(rows)


@bp.post("/tasks/<int:task_id>/attachments")
@auth_required()
def upload_attachment(task_id: int):
    task = access.require_task_owner(g.user, task_id)

    if "file" not in request.files:
        raise ApiError("No file was provided.", 422, {"file": "Required."})
    upload = request.files["file"]
    if not upload or not upload.filename:
        raise ApiError("No file was selected.", 422, {"file": "Required."})

    original = secure_filename(upload.filename)
    if not original:
        raise ApiError("Invalid file name.", 422, {"file": "Invalid file name."})

    suffix = Path(original).suffix.lower()
    if suffix not in config.ALLOWED_UPLOAD_EXTENSIONS:
        raise ApiError(
            f"File type “{suffix or 'unknown'}” is not allowed.", 422,
            {"file": "Allowed: images, PDF, Office documents, text, CSV, archives."},
        )

    upload.stream.seek(0, 2)
    size = upload.stream.tell()
    upload.stream.seek(0)
    if size == 0:
        raise ApiError("The selected file is empty.", 422, {"file": "Empty file."})
    if size > config.MAX_UPLOAD_BYTES:
        raise ApiError(
            f"File is too large. Maximum size is {config.MAX_UPLOAD_BYTES // (1024 * 1024)} MB.",
            413, {"file": "File too large."},
        )

    stored_name = f"{uuid.uuid4().hex}{suffix}"
    destination = config.UPLOAD_DIR / stored_name
    upload.save(destination)

    _, attachment_id = execute(
        """INSERT INTO attachments (task_id, uploaded_by, file_name, file_path, file_size, file_type)
           VALUES (%s, %s, %s, %s, %s, %s)""",
        (task_id, g.user["user_id"], original, stored_name, size,
         upload.mimetype or mimetypes.guess_type(original)[0]),
    )
    log_activity(f"Uploaded “{original}” to “{task['title']}”", "attachment", attachment_id,
                 user_id=g.user["user_id"])

    recipients = {task["assigned_to"], task["manager_id"]}
    recipients.discard(g.user["user_id"])
    notify([uid for uid in recipients if uid],
           f"{g.user['name']} attached {original} to “{task['title']}”.",
           f"/tasks?task={task_id}")
    return ok(_attachment(attachment_id), "File uploaded.", 201)


@bp.get("/attachments/<int:attachment_id>/download")
@auth_required()
def download_attachment(attachment_id: int):
    attachment = _attachment(attachment_id)
    if not attachment:
        raise ApiError("Attachment not found.", 404)
    access.require_task_view(g.user, attachment["task_id"])

    stored = Path(attachment["file_path"]).name
    path = config.UPLOAD_DIR / stored
    if not path.is_file():
        # Seeded files live next to the code, which is read-only on hosts like
        # Vercel, so fall back to the bundled copies before giving up.
        bundled = config.BUNDLED_UPLOAD_DIR / stored
        if bundled.is_file():
            path = bundled
    if not path.is_file():
        raise ApiError("The stored file is missing on the server.", 404)

    return send_file(path, as_attachment=True, download_name=attachment["file_name"])


@bp.delete("/attachments/<int:attachment_id>")
@auth_required()
def delete_attachment(attachment_id: int):
    attachment = _attachment(attachment_id)
    if not attachment:
        raise ApiError("Attachment not found.", 404)
    access.require_task_view(g.user, attachment["task_id"])
    if attachment["uploaded_by"] != g.user["user_id"] and g.user["role"] not in ("admin", "project_lead"):
        raise ApiError("You can only delete files you uploaded.", 403)

    path = config.UPLOAD_DIR / Path(attachment["file_path"]).name
    try:
        if path.exists():
            path.unlink()
    except OSError:
        # Bundled copies sit on a read-only filesystem; dropping the database
        # row is still the right outcome for the delete request.
        pass
    execute("DELETE FROM attachments WHERE attachment_id = %s", (attachment_id,))
    log_activity(f"Deleted attachment “{attachment['file_name']}”", "attachment", attachment_id,
                 user_id=g.user["user_id"])
    return ok(message="Attachment deleted.")
