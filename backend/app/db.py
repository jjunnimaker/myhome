"""Supabase(PostgreSQL) 연결."""

from collections.abc import Iterator
from functools import lru_cache

from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import Session

from app.config import settings
from app.errors import api_error


def to_sqlalchemy_url(url: str) -> str:
    """Supabase가 주는 postgresql:// 주소를 psycopg 드라이버용으로 바꿉니다."""
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url.removeprefix(prefix)
    return url


@lru_cache
def get_engine() -> Engine:
    if not settings.database_url:
        raise RuntimeError("DATABASE_URL이 비어 있습니다. backend/.env를 확인하세요.")
    # prepare_threshold=None: Supabase 연결 풀러에서 준비된 문장 충돌을 막습니다.
    return create_engine(
        to_sqlalchemy_url(settings.database_url),
        pool_pre_ping=True,
        connect_args={"prepare_threshold": None, "connect_timeout": 10},
    )


def get_session() -> Iterator[Session]:
    if not settings.database_url:
        raise api_error(503, "DB_NOT_CONFIGURED")
    with Session(get_engine()) as session:
        yield session
