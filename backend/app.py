"""Flask application factory for the Task Management System API."""
import logging
import os
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path

from flask import Flask, jsonify, request, send_from_directory
from flask.json.provider import DefaultJSONProvider
from flask_cors import CORS
from pymysql.err import IntegrityError, MySQLError

from config.settings import PROJECT_ROOT, config
from utils import ApiError, fail


def frontend_dist() -> Path | None:
    """Directory holding the built React app, if it exists.

    ``frontend/dist`` is used by local production runs and the Docker image;
    on Vercel the same build is copied to ``public/`` while deploying.
    """
    for candidate in (PROJECT_ROOT / "frontend" / "dist", PROJECT_ROOT / "public"):
        if (candidate / "index.html").is_file():
            return candidate
    return None

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(message)s",
)
logger = logging.getLogger("tms")


class ISOJSONProvider(DefaultJSONProvider):
    """Serialize dates and decimals in a frontend-friendly format."""

    def default(self, obj):
        if isinstance(obj, (datetime, date)):
            return obj.isoformat()
        if isinstance(obj, Decimal):
            # MySQL SUM()/ROUND() return Decimal; charts need real numbers.
            return int(obj) if obj == obj.to_integral_value() else float(obj)
        try:
            return super().default(obj)
        except TypeError:
            return str(obj)


def create_app() -> Flask:
    app = Flask(__name__)
    app.json = ISOJSONProvider(app)
    app.config["SECRET_KEY"] = config.SECRET_KEY
    app.config["MAX_CONTENT_LENGTH"] = config.MAX_UPLOAD_BYTES + (512 * 1024)

    CORS(
        app,
        resources={r"/api/*": {"origins": config.CORS_ORIGINS}},
        allow_headers=["Content-Type", "Authorization"],
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    )

    from routes.activity import bp as activity_bp
    from routes.attachments import bp as attachments_bp
    from routes.auth import bp as auth_bp
    from routes.comments import bp as comments_bp
    from routes.dashboard import bp as dashboard_bp
    from routes.notifications import bp as notifications_bp
    from routes.projects import bp as projects_bp
    from routes.reports import bp as reports_bp
    from routes.tasks import bp as tasks_bp
    from routes.teams import bp as teams_bp
    from routes.users import bp as users_bp

    for blueprint in (
        auth_bp, dashboard_bp, users_bp, teams_bp, projects_bp, tasks_bp,
        comments_bp, attachments_bp, notifications_bp, reports_bp,
        activity_bp,
    ):
        app.register_blueprint(blueprint)

    # Hand the request's pooled database connection back after every request.
    from database import release_request_connection

    app.teardown_appcontext(release_request_connection)

    @app.after_request
    def security_headers(response):
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "no-referrer")
        if request.path.startswith("/api/"):
            response.headers.setdefault("Cache-Control", "no-store")
        return response

    @app.get("/", defaults={"path": "index.html"})
    @app.get("/<path:path>")
    def serve_frontend(path):
        """Single-page app: static files when they exist, index.html otherwise."""
        dist = frontend_dist()
        if dist is None:
            return fail("The frontend build is missing. Run 'npm run build' in frontend/.", 404)
        if path.startswith("api/"):
            return fail("Endpoint not found.", 404)

        candidate = (dist / path).resolve()
        if candidate.is_file() and dist.resolve() in candidate.parents:
            response = send_from_directory(dist, path)
            # Hashed build files never change name, so they can be kept forever.
            if path.startswith("assets/"):
                response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
            return response
        # A missing build file (an older deploy's chunk) must not be answered
        # with index.html: the browser would reject it as the wrong MIME type.
        if "." in path.rsplit("/", 1)[-1]:
            return fail("Not found.", 404)
        return send_from_directory(dist, "index.html")

    @app.get("/api/health")
    def health():
        from database import ping

        return jsonify({"success": True, "data": {"api": "ok", "database": ping()}})

    @app.errorhandler(ApiError)
    def handle_api_error(error: ApiError):
        return fail(error.message, error.status, error.errors)

    @app.errorhandler(IntegrityError)
    def handle_integrity(error):
        logger.warning("Integrity error: %s", error)
        text = str(error)
        if "Duplicate entry" in text:
            return fail("That record already exists.", 409)
        if "foreign key" in text.lower():
            return fail("This record is still referenced by other data.", 409)
        return fail("The data could not be saved because of a database constraint.", 400)

    @app.errorhandler(MySQLError)
    def handle_db_error(error):
        logger.error("Database error: %s", error)
        return fail("A database error occurred. Please try again.", 500)

    @app.errorhandler(413)
    def too_large(_error):
        return fail(
            f"File is too large. Maximum size is {config.MAX_UPLOAD_BYTES // (1024 * 1024)} MB.",
            413,
        )

    @app.errorhandler(404)
    def not_found(_error):
        if request.path.startswith("/api/"):
            return fail("Endpoint not found.", 404)
        return fail("Not found.", 404)

    @app.errorhandler(405)
    def method_not_allowed(_error):
        return fail("Method not allowed for this endpoint.", 405)

    @app.errorhandler(Exception)
    def unhandled(error):
        logger.exception("Unhandled error on %s %s", request.method, request.path)
        return fail("Something went wrong on the server. Please try again.", 500)

    return app


app = create_app()


if __name__ == "__main__":
    debug = os.getenv("FLASK_ENV", "development") == "development"
    app.run(host=config.API_HOST, port=config.API_PORT, debug=debug, use_reloader=False)
