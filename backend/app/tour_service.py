"""관광 데이터를 저장해 두고 꺼냅니다. DB가 없으면 메모리에 둡니다."""

import logging
import threading
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app import tour_api
from app.config import settings
from app.db import get_engine
from app.models import Place, Review

FRESH_FOR = timedelta(hours=6)
RETRY_AFTER = timedelta(minutes=5)  # 일부 호출이 실패했을 때
log = logging.getLogger("uvicorn.error")


class _State:
    lock = threading.Lock()  # 동시에 요청이 와도 갱신은 한 번만 합니다.
    next_sync: datetime | None = None
    places: dict[str, dict] = {}  # DB가 없을 때만 씁니다.


state = _State()


def now() -> datetime:
    return datetime.now(timezone.utc)


def db_enabled() -> bool:
    return bool(settings.database_url)


def _save(tours: tour_api.Tours) -> None:
    if not db_enabled():
        kept = {} if tours.complete else state.places
        state.places = {**kept, **{p["content_id"]: {**kept.get(p["content_id"], {}), **p} for p in tours.places}}
        return
    with Session(get_engine()) as session, session.begin():
        if tours.complete:  # 전부 성공했을 때만 목록에서 빠진 곳을 숨깁니다. 행은 지우지 않습니다.
            session.execute(update(Place).values(is_active=False, is_popular=False))
        for row in tours.places:
            place = session.get(Place, row["content_id"]) or Place(content_id=row["content_id"])
            for column, value in row.items():
                setattr(place, column, value)
            place.is_active = True
            place.synced_at = now()
            session.add(place)


def sync_if_stale() -> None:
    with state.lock:
        if state.next_sync and now() < state.next_sync:
            return
        try:
            tours = tour_api.fetch_tours()
        except tour_api.TourApiError:
            state.next_sync = now() + RETRY_AFTER
            raise
        _save(tours)
        state.next_sync = now() + (FRESH_FOR if tours.complete else RETRY_AFTER)


def sync_in_background() -> None:
    try:
        sync_if_stale()
    except Exception as error:  # 저장해 둔 값을 계속 보여줍니다.
        log.warning("관광 데이터 갱신 실패: %s", type(error).__name__)


def _last_synced() -> datetime | None:
    with Session(get_engine()) as session:
        value = session.scalar(select(func.max(Place.synced_at)))
    if value and value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value


def needs_first_sync() -> bool:
    """저장한 것이 있으면 False. 이때 갱신 시각은 DB 기록으로 정합니다."""
    if not db_enabled():
        return not state.places
    last = _last_synced()
    if last and state.next_sync is None:
        state.next_sync = last + FRESH_FOR
    return last is None


def _to_item(row: dict) -> dict:
    return {field: row.get(column, "") for column, field in tour_api.FIELDS.items()}


def list_tours() -> dict:
    if not db_enabled():
        rows = list(state.places.values())
        items = [{**_to_item(r), "reviewCount": 0} for r in rows]
        popular = [r["content_id"] for r in rows if r["is_popular"]]
    else:
        counts = select(Review.content_id, func.count().label("n")).group_by(Review.content_id).subquery()
        query = (
            select(Place, func.coalesce(counts.c.n, 0))
            .outerjoin(counts, counts.c.content_id == Place.content_id)
            .where(Place.is_active)
            .order_by(Place.is_popular.desc(), Place.ldong_regn_cd, Place.content_type_id, Place.title)
        )
        with Session(get_engine()) as session:
            found = session.execute(query).all()
        items = [{**_to_item(p.__dict__), "reviewCount": n} for p, n in found]
        popular = [p.content_id for p, _ in found if p.is_popular]
    return {"items": items, "popularIds": popular, "reviewsEnabled": db_enabled()}


def get_overview(content_id: str) -> str | None:
    """모르는 여행지면 None. 아무 번호로나 TourAPI를 호출하지 못하게 합니다."""
    if not db_enabled():
        row = state.places.get(content_id)
        if row is None:
            return None
        if "overview" not in row:
            row["overview"] = tour_api.fetch_overview(content_id)
        return row["overview"]
    with Session(get_engine()) as session:
        place = session.get(Place, content_id)
        if place is None:
            return None
        if place.overview is None:
            place.overview = tour_api.fetch_overview(content_id)
            session.commit()
        return place.overview
