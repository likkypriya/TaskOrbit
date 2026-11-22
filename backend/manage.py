"""Database management CLI.

Usage:
    python manage.py init-db   # create database + tables from database/schema.sql
    python manage.py seed      # insert demo users, teams, projects and tasks
    python manage.py reset     # init-db + seed
    python manage.py deploy    # create tables if missing, seed only an empty database
    python manage.py check     # verify the connection and row counts
"""
import sys
from pathlib import Path

import pymysql
from pymysql.cursors import DictCursor

from config.settings import PROJECT_ROOT, config

SCHEMA_FILE = PROJECT_ROOT / "database" / "schema.sql"


def _connect(with_db: bool = False):
    from database import ssl_options

    return pymysql.connect(
        host=config.DB_HOST,
        port=config.DB_PORT,
        user=config.DB_USER,
        password=config.DB_PASSWORD,
        database=config.DB_NAME if with_db else None,
        charset="utf8mb4",
        cursorclass=DictCursor,
        autocommit=True,
        ssl=ssl_options(),
    )


def _schema_statements():
    if not SCHEMA_FILE.exists():
        raise SystemExit(f"Schema file not found: {SCHEMA_FILE}")

    sql = SCHEMA_FILE.read_text(encoding="utf-8")
    statements = []
    buffer = []
    for line in sql.splitlines():
        stripped = line.strip()
        if stripped.startswith("--") or not stripped:
            continue
        buffer.append(line)
        if stripped.endswith(";"):
            statements.append("\n".join(buffer).strip().rstrip(";"))
            buffer = []
    if buffer:
        statements.append("\n".join(buffer).strip())
    return statements


def init_db():
    statements = _schema_statements()
    conn = _connect(with_db=False)
    try:
        with conn.cursor() as cur:
            for statement in statements:
                cur.execute(statement)
    finally:
        conn.close()
    print(f"Database '{config.DB_NAME}' created with {len(statements)} statements.")


def seed():
    from seed import run_seed

    run_seed()


def _is_db_level(statement: str) -> bool:
    """CREATE DATABASE / USE are not allowed on most managed MySQL hosts."""
    head = " ".join(statement.split()[:2]).lower()
    return head.startswith("create database") or head.startswith("use ")


def deploy():
    """Non-destructive startup step for a hosted database.

    Creates the tables when they are missing and seeds the demo dataset only when
    the database is empty, so restarts never wipe real data.
    """
    from database import query_scalar

    statements = [s for s in _schema_statements() if not _is_db_level(s)]
    # Never drop tables on a deployed database.
    statements = [s for s in statements if not s.strip().lower().startswith("drop table")]

    conn = _connect(with_db=True)
    try:
        with conn.cursor() as cur:
            cur.execute("SHOW TABLES LIKE 'users'")
            exists = cur.fetchone()
            if exists:
                print("Schema already present; skipping table creation.")
            else:
                for statement in statements:
                    cur.execute(statement)
                print(f"Schema created with {len(statements)} statements.")
    finally:
        conn.close()

    users = query_scalar("SELECT COUNT(*) AS n FROM users", default=0)
    if users:
        print(f"Database already has {users} users; demo data not reseeded.")
    else:
        print("Empty database; loading the demo dataset.")
        seed()


def check():
    conn = _connect(with_db=True)
    try:
        with conn.cursor() as cur:
            cur.execute("SHOW TABLES")
            tables = [list(row.values())[0] for row in cur.fetchall()]
            print(f"Connected to {config.DB_NAME} on {config.DB_HOST}:{config.DB_PORT}")
            for table in tables:
                cur.execute(f"SELECT COUNT(*) AS n FROM `{table}`")
                print(f"  {table:<16} {cur.fetchone()['n']:>5} rows")
    finally:
        conn.close()


COMMANDS = {
    "init-db": init_db,
    "seed": seed,
    "reset": lambda: (init_db(), seed()),
    "deploy": deploy,
    "check": check,
}


def main():
    command = sys.argv[1] if len(sys.argv) > 1 else "check"
    if command not in COMMANDS:
        print(__doc__)
        raise SystemExit(1)
    COMMANDS[command]()


if __name__ == "__main__":
    main()
