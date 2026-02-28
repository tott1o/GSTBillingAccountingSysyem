import pymysql
from config import Config


def get_connection():
    """Return a new PyMySQL connection (DictCursor by default)."""
    return pymysql.connect(
        host=Config.DB_HOST,
        port=Config.DB_PORT,
        user=Config.DB_USER,
        password=Config.DB_PASSWORD,
        database=Config.DB_NAME,
        charset='utf8mb4',
        cursorclass=pymysql.cursors.DictCursor,
        autocommit=False,
    )


def query(sql, params=None):
    """Run a SELECT and return all rows as list[dict]."""
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(sql, params or ())
            return cur.fetchall()
    finally:
        conn.close()


def query_one(sql, params=None):
    """Run a SELECT and return a single row dict (or None)."""
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(sql, params or ())
            return cur.fetchone()
    finally:
        conn.close()


def execute(sql, params=None):
    """Run an INSERT / UPDATE / DELETE. Returns lastrowid."""
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(sql, params or ())
            conn.commit()
            return cur.lastrowid
    finally:
        conn.close()


def execute_many(statements, conn=None):
    """Run multiple statements inside a single transaction.
    Each item in `statements` is a (sql, params) tuple.
    Returns the lastrowid of the final statement.
    """
    own_conn = conn is None
    if own_conn:
        conn = get_connection()
    try:
        with conn.cursor() as cur:
            last_id = None
            for sql, params in statements:
                cur.execute(sql, params or ())
                last_id = cur.lastrowid
            conn.commit()
            return last_id
    except Exception:
        conn.rollback()
        raise
    finally:
        if own_conn:
            conn.close()
