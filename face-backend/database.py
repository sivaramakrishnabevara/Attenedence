from contextlib import contextmanager
from typing import List
import numpy as np
import mysql.connector
from mysql.connector import pooling
from config import DB_HOST, DB_NAME, DB_PASSWORD, DB_PORT, DB_USER, MODEL_VERSION

_pool: pooling.MySQLConnectionPool | None = None


def get_pool() -> pooling.MySQLConnectionPool:
    global _pool
    if _pool is None:
        _pool = pooling.MySQLConnectionPool(
            pool_name="attendance_face_pool",
            pool_size=8,
            pool_reset_session=True,
            host=DB_HOST,
            port=DB_PORT,
            user=DB_USER,
            password=DB_PASSWORD,
            database=DB_NAME,
            charset="utf8mb4",
            use_unicode=True,
        )
    return _pool


@contextmanager
def get_db_connection():
    conn = get_pool().get_connection()
    try:
        yield conn
    finally:
        conn.close()


def ensure_face_embeddings_table() -> None:
    """Safely creates the face_embeddings table if it does not exist."""
    ddl = """
    CREATE TABLE IF NOT EXISTS face_embeddings (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      emp_id VARCHAR(50) NOT NULL,
      name VARCHAR(150) NOT NULL,
      angle_index TINYINT UNSIGNED NOT NULL,
      embedding BLOB NOT NULL,
      embedding_dimension SMALLINT UNSIGNED NOT NULL DEFAULT 128,
      model_version VARCHAR(100) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_employee_angle (emp_id, angle_index),
      KEY idx_face_employee (emp_id),
      CONSTRAINT fk_face_embeddings_employee
        FOREIGN KEY (emp_id) REFERENCES employees (emp_id)
        ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    """
    with get_db_connection() as conn:
        cur = conn.cursor()
        try:
            cur.execute(ddl)
            conn.commit()
        finally:
            cur.close()


def check_db_health() -> tuple[bool, int]:
    """Checks live MySQL connectivity and returns total registered face vectors."""
    with get_db_connection() as conn:
        cur = conn.cursor()
        try:
            cur.execute("SELECT COUNT(*) FROM face_embeddings")
            row = cur.fetchone()
            return True, int(row[0] if row else 0)
        finally:
            cur.close()


def employee_exists(emp_id: str) -> bool:
    with get_db_connection() as conn:
        cur = conn.cursor()
        try:
            cur.execute("SELECT 1 FROM employees WHERE emp_id = %s LIMIT 1", (emp_id,))
            return cur.fetchone() is not None
        finally:
            cur.close()


def get_employee_angle_count(emp_id: str) -> int:
    with get_db_connection() as conn:
        cur = conn.cursor()
        try:
            cur.execute("SELECT COUNT(*) FROM face_embeddings WHERE emp_id = %s", (emp_id,))
            row = cur.fetchone()
            return int(row[0] if row else 0)
        finally:
            cur.close()


def replace_employee_embeddings(emp_id: str, name: str, embeddings: List[np.ndarray]) -> int:
    """Atomically replaces an employee's face embeddings in MySQL."""
    with get_db_connection() as conn:
        conn.start_transaction()
        cur = conn.cursor()
        try:
            cur.execute("DELETE FROM face_embeddings WHERE emp_id = %s", (emp_id,))
            for idx, emb in enumerate(embeddings, start=1):
                if emb.shape != (128,) or not np.isfinite(emb).all():
                    raise ValueError("Invalid 128-dimensional embedding vector.")
                blob = emb.astype(np.float32).tobytes()
                cur.execute(
                    """
                    INSERT INTO face_embeddings
                      (emp_id, name, angle_index, embedding, embedding_dimension, model_version)
                    VALUES (%s, %s, %s, %s, %s, %s)
                    """,
                    (emp_id, name, idx, blob, 128, MODEL_VERSION),
                )
            conn.commit()
            return len(embeddings)
        except Exception:
            conn.rollback()
            raise
        finally:
            cur.close()


def get_employee_embeddings(emp_id: str) -> List[np.ndarray]:
    """Retrieves and deserializes all stored 128-d float32 embeddings for an employee."""
    with get_db_connection() as conn:
        cur = conn.cursor()
        try:
            cur.execute(
                """
                SELECT embedding, embedding_dimension
                FROM face_embeddings
                WHERE emp_id = %s
                ORDER BY angle_index ASC
                """,
                (emp_id,),
            )
            rows = cur.fetchall()
            vectors: List[np.ndarray] = []
            for blob, dim in rows:
                vec = np.frombuffer(bytes(blob), dtype=np.float32)
                if vec.shape == (int(dim),) and int(dim) == 128 and np.isfinite(vec).all():
                    vectors.append(vec)
            return vectors
        finally:
            cur.close()


def delete_employee_embeddings(emp_id: str) -> int:
    with get_db_connection() as conn:
        conn.start_transaction()
        cur = conn.cursor()
        try:
            cur.execute("DELETE FROM face_embeddings WHERE emp_id = %s", (emp_id,))
            deleted = cur.rowcount or 0
            conn.commit()
            return int(deleted)
        except Exception:
            conn.rollback()
            raise
        finally:
            cur.close()
