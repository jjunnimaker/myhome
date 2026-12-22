"""환경변수 읽기. 값은 backend/.env 또는 서버 설정에 둡니다."""

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")


@dataclass(frozen=True)
class Settings:
    database_url: str
    tour_api_key: str
    allowed_origins: list[str]


def load_settings() -> Settings:
    origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173")
    return Settings(
        database_url=os.getenv("DATABASE_URL", "").strip(),
        tour_api_key=os.getenv("TOUR_API_KEY", "").strip(),
        allowed_origins=[o.strip().rstrip("/") for o in origins.split(",") if o.strip()],
    )


settings = load_settings()
