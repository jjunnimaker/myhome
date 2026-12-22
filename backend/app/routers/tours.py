from fastapi import APIRouter, BackgroundTasks, Query

from app import tour_service
from app.errors import api_error
from app.tour_api import TourApiError

router = APIRouter(prefix="/api")


@router.get("/tours")
def tours(background: BackgroundTasks) -> dict:
    if tour_service.needs_first_sync():
        try:
            tour_service.sync_if_stale()
        except TourApiError as error:
            raise api_error(502, str(error)) from None
        if tour_service.needs_first_sync():  # 직전에 실패해서 잠시 다시 부르지 않는 중
            raise api_error(502, "NO_DATA")
    else:
        background.add_task(tour_service.sync_in_background)
    return tour_service.list_tours()


@router.get("/overview")
def overview(content_id: str = Query(alias="contentId", pattern=r"^\d{1,10}$")) -> dict[str, str]:
    try:
        text = tour_service.get_overview(content_id)
    except TourApiError as error:
        raise api_error(502, str(error)) from None
    if text is None:
        raise api_error(404, "NOT_FOUND")
    return {"overview": text}
