"""WSGI entrypoint for Vercel.

Vercel looks for a top-level ``app`` object in ``app.py``, ``index.py``,
``server.py``, ``main.py`` or ``wsgi.py`` at the project root. The Flask
application itself lives in ``backend/app.py`` and imports its own modules as
top-level packages (``config``, ``routes``, ``middleware``, ...), so the
``backend`` directory has to be importable before it is loaded.
"""
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app import app  # noqa: E402,F401  the Flask instance Vercel serves
