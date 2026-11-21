"""MySQL access layer: connections, helpers and transactions."""
from contextlib import contextmanager
from pathlib import Path

import pymysql
from pymysql.cursors import DictCursor

from config.settings import PROJECT_ROOT, config


def ssl_options():
    """TLS settings for managed MySQL hosts that provide their own CA file."""
    if not config.DB_SSL_CA:
        return None
    ca = Path(config.DB_SSL_CA)
    if not ca.is_absolute():
        ca = PROJECT_ROOT / ca
    return {"ca": str(ca)}


def _connect(with_db: bool = True):
    return pymysql.connect(
        host=config.DB_HOST,
        port=config.DB_PORT,
        user=config.DB_USER,
        password=config.DB_PASSWORD,
        database=config.DB_NAME if with_db else None,
        charset="utf8mb4",
        cursorclass=DictCursor,
        autocommit=False,
        ssl=ssl_options(),
    )


@contextmanager
def get_cursor(commit: bool = False):
    """Yield a cursor inside a transaction; commit only when commit=True."""
    conn = _connect()
    try:
        with conn.cursor() as cur:
            yield cur
        if commit:
            conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def query_all(sql: str, params=None):
    with get_cursor() as cur:
        cur.execute(sql, params or ())
        return cur.fetchall()


def query_one(sql: str, params=None):
    with get_cursor() as cur:
        cur.execute(sql, params or ())
        return cur.fetchone()


def query_scalar(sql: str, params=None, default=None):
    row = query_one(sql, params)
    if not row:
        return default
    value = next(iter(row.values()))
    return default if value is None else value


def execute(sql: str, params=None):
    """Run a write statement and return (rowcount, lastrowid)."""
    with get_cursor(commit=True) as cur:
        cur.execute(sql, params or ())
        return cur.rowcount, cur.lastrowid


@contextmanager
def transaction():
    """Group several statements atomically. Yields a cursor."""
    conn = _connect()
    try:
        with conn.cursor() as cur:
            yield cur
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def ping() -> bool:
    try:
        conn = _connect()
        conn.ping(reconnect=False)
        conn.close()
        return True
    except Exception:
        return False
