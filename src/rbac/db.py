"""SQLAlchemy 引擎与会话工厂。

SQLite 每个连接需显式 `PRAGMA foreign_keys=ON`（design doc §7.3），
通过 `connect_event` 监听器实现；MySQL 下自动跳过。
"""
from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from .config import get_settings


class Base(DeclarativeBase):
    pass


def create_db() -> tuple:
    """返回 (engine, SessionLocal, SessionLocal 说明见模块 docstring)。"""
    import os

    settings = get_settings()
    if settings.is_sqlite and not settings.database_url.endswith(":memory:"):
        # 文件型 SQLite：确保目录存在（如 ./data/rbac.db）
        db_file = settings.database_url.split("///")[-1]
        parent = os.path.dirname(db_file)
        if parent:
            os.makedirs(parent, exist_ok=True)
    connect_args = {"check_same_thread": False} if settings.is_sqlite else {}
    engine = create_engine(settings.database_url, connect_args=connect_args, future=True)

    if settings.is_sqlite:

        @event.listens_for(engine, "connect")
        def _fk_pragma_on(dbapi_connection, _record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

    SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False, future=True)
    return engine, SessionLocal


engine, SessionLocal = create_db()


def get_db():
    """FastAPI 依赖：请求级会话，结束自动关闭。"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
