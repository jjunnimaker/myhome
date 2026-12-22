"""Supabase에 테이블이 있고 RLS가 켜졌는지 확인합니다. 읽기만 합니다.

실행: python -m app.check_db
"""

import sys

from sqlalchemy import inspect, text
from sqlalchemy.exc import SQLAlchemyError

from app.db import get_engine
from app.models import Base


def find_problems(connection) -> list[str]:
    problems = []
    inspector = inspect(connection)
    for name, table in Base.metadata.tables.items():
        if not inspector.has_table(name, schema="public"):
            problems.append(f"{name}: 테이블이 없습니다.")
            continue
        columns = {c["name"] for c in inspector.get_columns(name, schema="public")}
        missing = sorted(set(table.columns.keys()) - columns)
        if missing:
            problems.append(f"{name}: 없는 컬럼 {', '.join(missing)}")
        params = {"name": name}
        if not connection.scalar(
            text("select relrowsecurity from pg_class where oid = to_regclass('public.' || :name)"), params
        ):
            problems.append(f"{name}: RLS가 꺼져 있습니다.")
        if connection.scalar(
            text("select count(*) from pg_policies where schemaname = 'public' and tablename = :name"), params
        ):
            problems.append(f"{name}: RLS 정책이 있습니다. 공개 접근이 열렸는지 확인하세요.")
    return problems


def main() -> int:
    try:
        with get_engine().connect() as connection:
            problems = find_problems(connection)
    except (RuntimeError, SQLAlchemyError) as error:
        # 접속 문자열이 출력에 섞이지 않도록 오류 종류만 알립니다.
        message = str(error) if isinstance(error, RuntimeError) else type(error).__name__
        print(f"DB에 연결하지 못했습니다: {message}")
        return 1
    print("\n".join(problems) if problems else "확인 완료: places, reviews 테이블이 있고 RLS가 켜져 있습니다.")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
