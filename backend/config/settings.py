"""Application configuration loaded from environment variables."""
import os
import tempfile
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_DIR.parent

load_dotenv(PROJECT_ROOT / ".env")


def _int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, default))
    except (TypeError, ValueError):
        return default


class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-key-change-me")
    JWT_EXPIRES_HOURS = _int("JWT_EXPIRES_HOURS", 12)

    DB_HOST = os.getenv("DB_HOST", "127.0.0.1")
    DB_PORT = _int("DB_PORT", 3306)
    DB_USER = os.getenv("DB_USER", "root")
    DB_PASSWORD = os.getenv("DB_PASSWORD", "")
    DB_NAME = os.getenv("DB_NAME", "tms")
    # Managed MySQL hosts (Aiven, TiDB, ...) use their own CA certificate.
    # Leave empty to negotiate TLS with the system certificate store.
    DB_SSL_CA = os.getenv("DB_SSL_CA", "").strip()

    API_HOST = os.getenv("API_HOST", "127.0.0.1")
    API_PORT = _int("API_PORT", 5000)

    CORS_ORIGINS = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]

    MAX_UPLOAD_BYTES = _int("MAX_UPLOAD_MB", 10) * 1024 * 1024

    ALLOWED_UPLOAD_EXTENSIONS = {
        ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx",
        ".txt", ".csv", ".md", ".png", ".jpg", ".jpeg", ".gif", ".webp",
        ".zip", ".rar", ".7z", ".json",
    }


def _resolve_upload_dir() -> Path:
    """Pick a writable directory for uploaded files.

    Serverless hosts such as Vercel mount the deployment read-only, where the
    only writable location is the system temp directory. Falling back to it
    keeps the API working instead of failing at import time.
    """
    raw = os.getenv("UPLOAD_DIR", "uploads").strip() or "uploads"
    path = Path(raw)
    if not path.is_absolute():
        path = BACKEND_DIR / path
    try:
        path.mkdir(parents=True, exist_ok=True)
        return path
    except OSError:
        fallback = Path(tempfile.gettempdir()) / "tms-uploads"
        fallback.mkdir(parents=True, exist_ok=True)
        return fallback


config = Config()
config.UPLOAD_DIR = _resolve_upload_dir()
# Files shipped with the code. Serverless hosts mount the deployment read-only,
# so uploads land in the temp directory while these stay readable.
config.BUNDLED_UPLOAD_DIR = BACKEND_DIR / "uploads"
