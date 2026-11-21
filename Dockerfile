# ---- build the React app -------------------------------------------------
FROM node:20-alpine AS web

WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# ---- python runtime ------------------------------------------------------
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PORT=8000

WORKDIR /app

COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

COPY backend/ ./backend/
COPY database/ ./database/
COPY --from=web /web/dist ./frontend/dist

RUN mkdir -p /app/backend/uploads

WORKDIR /app/backend

EXPOSE 8000

# `manage.py deploy` creates the tables when missing and seeds the demo dataset
# only when the database is empty, so restarts keep existing data.
CMD ["sh", "-c", "python manage.py deploy && exec gunicorn --bind 0.0.0.0:${PORT:-8000} --workers ${WEB_CONCURRENCY:-3} --timeout 120 --access-logfile - app:app"]
