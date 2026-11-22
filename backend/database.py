"""MySQL access layer: pooled connections, helpers and transactions.

Opening a MySQL connection costs a TCP handshake, an authentication exchange
and (on managed hosts) a TLS negotiation — roughly 200 ms even on localhost and
considerably more over the internet. Every API request needs several queries,
so connecting per query made pages feel slow. Connections are now borrowed from
a process-wide pool and reused for the whole request.
"""
import atexit
import queue
from contextlib import contextmanager
from pathlib import Path

import pymysql
from flask import g, has_app_context
from pymysql.constants import CLIENT
from pymysql.cursors import DictCursor

from config.settings import PROJECT_ROOT, config

# Idle connections kept warm for the next request.
_IDLE_CONNECTIONS: "queue.LifoQueue" = queue.LifoQueue()
_MAX_IDLE = 8


def ssl_options():
    """TLS settings for managed MySQL hosts that provide their own CA file."""
    if not config.DB_SSL_CA:
        return None
    ca = Path(config.DB_SSL_CA)
    if not ca.is_absolute():
        ca = PROJECT_ROOT / ca
    return {"ca": str(ca)}


def _connect(with_db: bool = True, autocommit: bool = False):
    return pymysql.connect(
        host=config.DB_HOST,
        port=config.DB_PORT,
        user=config.DB_USER,
        password=config.DB_PASSWORD,
        database=config.DB_NAME if with_db else None,
        charset="utf8mb4",
        cursorclass=DictCursor,
        autocommit=autocommit,
        ssl=ssl_options(),
        # Lets a single round trip carry several SELECTs (see query_batch).
        client_flag=CLIENT.MULTI_STATEMENTS,
    )


# ---------------------------------------------------------------------
# Connection pool
# ---------------------------------------------------------------------
def _discard(conn) -> None:
    try:
        conn.close()
    except Exception:
        pass


def _checkout():
    """Take a warm connection from the pool, or open a new one.

    Pooled connections run in autocommit mode, so a finished read leaves no
    open transaction behind and returning one to the pool needs no round trip.
    """
    while True:
        try:
            conn = _IDLE_CONNECTIONS.get_nowait()
        except queue.Empty:
            return _connect(autocommit=True)
        try:
            # Reconnects transparently if the server dropped the idle socket.
            conn.ping(reconnect=True)
            return conn
        except Exception:
            _discard(conn)


def _checkin(conn) -> None:
    try:
        conn.rollback()
    except Exception:
        _discard(conn)
        return
    if _IDLE_CONNECTIONS.qsize() < _MAX_IDLE:
        _IDLE_CONNECTIONS.put(conn)
    else:
        _discard(conn)


def _safe_rollback(conn) -> None:
    try:
        conn.rollback()
    except Exception:
        pass


@atexit.register
def close_pool() -> None:
    while True:
        try:
            _discard(_IDLE_CONNECTIONS.get_nowait())
        except queue.Empty:
            return


def _request_connection():
    """The connection bound to the current Flask request, if there is one."""
    if not has_app_context():
        return None
    conn = g.get("_tms_connection")
    if conn is None:
        conn = _checkout()
        g._tms_connection = conn
    return conn


def release_request_connection(_exc=None) -> None:
    """Flask teardown hook: give the request's connection back to the pool."""
    if not has_app_context():
        return
    conn = g.pop("_tms_connection", None)
    if conn is not None:
        _checkin(conn)


@contextmanager
def get_cursor(commit: bool = False):
    """Yield a cursor, reusing one pooled connection per request.

    Writes are committed immediately (pooled connections use autocommit), which
    matches the previous behaviour where every ``execute`` committed on its own.
    """
    conn = _request_connection()
    if conn is None:
        conn = _checkout()
        try:
            with conn.cursor() as cur:
                yield cur
            if commit:
                conn.commit()
        except Exception:
            _safe_rollback(conn)
            raise
        finally:
            _checkin(conn)
        return

    try:
        with conn.cursor() as cur:
            yield cur
        if commit:
            conn.commit()
    except Exception:
        _safe_rollback(conn)
        raise


def _interpolate(conn, sql: str, params) -> str:
    """Inline escaped parameters into a statement for a multi-statement batch."""
    if not params:
        return sql
    parts = sql.split("%s")
    if len(parts) - 1 != len(params):
        raise ValueError("Batch statement placeholder count does not match its parameters")
    out = [parts[0]]
    for value, tail in zip(params, parts[1:]):
        escaped = conn.escape(value)
        if isinstance(escaped, bytes):
            escaped = escaped.decode("utf-8")
        out.append(str(escaped))
        out.append(tail)
    return "".join(out)


def _run_batch(conn, statements) -> list:
    sql = ";\n".join(_interpolate(conn, stmt, params) for stmt, params in statements)
    with conn.cursor() as cur:
        cur.execute(sql)
        results = []
        while True:
            try:
                results.append(cur.fetchall())
            except pymysql.err.Error:
                results.append([])
            if not cur.nextset():
                break
    return results[:len(statements)]


def query_batch(statements):
    """Run several read-only statements in ONE round trip.

    ``statements`` is a list of ``(sql, params)`` pairs. The return value is a
    list of result sets in the same order, so a page that needs six summaries
    pays for one network round trip instead of six. Values are escaped by the
    driver, and SQL text is always written in code, never by a caller.
    """
    if not statements:
        return []

    conn = _request_connection()
    if conn is not None:
        return _run_batch(conn, statements)

    conn = _checkout()
    try:
        return _run_batch(conn, statements)
    except Exception:
        _safe_rollback(conn)
        raise
    finally:
        _checkin(conn)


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
        conn = _checkout()
    except Exception:
        return False
    try:
        conn.ping(reconnect=False)
        return True
    except Exception:
        _discard(conn)
        return False
    finally:
        if conn.open:
            _checkin(conn)
