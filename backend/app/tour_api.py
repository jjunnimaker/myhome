"""한국관광공사 TourAPI(KorService2) 호출. 인증키는 응답·로그·예외에 넣지 않습니다."""

import logging
import re
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from urllib.parse import unquote

import httpx

from app.config import settings

# httpx의 INFO 로그에는 인증키가 든 주소가 남으므로 끕니다.
logging.getLogger("httpx").setLevel(logging.WARNING)

BASE = "https://apis.data.go.kr/B551011/KorService2"
REGION_CODES = ["11", "26", "51", "50"]  # 서울, 부산, 강원, 제주 (법정동 시도코드)
TYPES = ["12", "14", "15", "39"]  # 관광지, 문화시설, 축제공연행사, 음식점
POPULAR = ["경복궁", "해운대해수욕장", "성산일출봉"]
PER_GROUP = "6"
WORKERS = 4  # 초당 호출 한도를 넘지 않게 나눠서 부릅니다.
FIELDS = {
    "content_id": "contentid",
    "content_type_id": "contenttypeid",
    "ldong_regn_cd": "lDongRegnCd",
    "title": "title",
    "addr1": "addr1",
    "tel": "tel",
    "first_image": "firstimage",
    "cpyrht_div_cd": "cpyrhtDivCd",
}


class TourApiError(Exception):
    pass


@dataclass
class Tours:
    places: list[dict]  # 컬럼 이름을 키로 씁니다. is_popular 포함
    complete: bool  # 모든 호출이 성공했는지


def call(path: str, params: dict[str, str]) -> list[dict]:
    key = settings.tour_api_key
    if not key:
        raise TourApiError("NO_KEY")
    if "%" in key:  # Encoding 키를 넣어도 두 번 인코딩되지 않게 합니다.
        key = unquote(key)
    query = {"serviceKey": key, "MobileOS": "WEB", "MobileApp": "WeekendTrip", "_type": "json", **params}
    try:
        data = httpx.get(f"{BASE}/{path}", params=query, timeout=10).json()
        header = (data.get("response") or {}).get("header") or {}
    except (httpx.HTTPError, ValueError, AttributeError):
        raise TourApiError("API_UNREACHABLE") from None  # 원래 예외에는 키가 든 주소가 있을 수 있습니다.
    if header.get("resultCode") != "0000":
        gateway = (data.get("OpenAPI_ServiceResponse") or {}).get("cmmMsgHeader") or {}
        raise TourApiError(gateway.get("errMsg") or header.get("resultMsg") or data.get("resultMsg") or "API_ERROR")
    items = data["response"]["body"].get("items") or {}  # 결과가 없으면 ""입니다.
    item = items.get("item", []) if isinstance(items, dict) else []
    return item if isinstance(item, list) else [item]


def today_in_korea() -> str:
    return datetime.now(timezone(timedelta(hours=9))).strftime("%Y%m%d")


def to_row(item: dict, content_type_id: str) -> dict:
    row = {column: str(item.get(field) or "") for column, field in FIELDS.items()}
    row["content_type_id"] = row["content_type_id"] or content_type_id
    row["is_popular"] = False
    return row


def _popular(keyword: str) -> list[dict]:
    found = call("searchKeyword2", {"keyword": keyword, "contentTypeId": "12", "numOfRows": "10"})
    hit = next((i for i in found if i.get("title") == keyword), None)
    hit = hit or next((i for i in found if str(i.get("title", "")).startswith(keyword)), None)
    return [{**to_row(hit, "12"), "is_popular": True}] if hit else []


def _group(region: str, content_type_id: str) -> list[dict]:
    common = {"lDongRegnCd": region, "numOfRows": PER_GROUP, "arrange": "O"}  # O: 대표이미지 있는 곳, 제목순
    if content_type_id == "15":  # 지난 축제 제외
        items = call("searchFestival2", {**common, "eventStartDate": today_in_korea()})
    else:
        items = call("areaBasedList2", {**common, "contentTypeId": content_type_id})
    return [to_row(i, content_type_id) for i in items]


def fetch_tours() -> Tours:
    jobs = [(_popular, (keyword,)) for keyword in POPULAR]
    jobs += [(_group, (region, kind)) for region in REGION_CODES for kind in TYPES]

    def run(job):
        function, args = job
        try:
            return function(*args)
        except TourApiError as error:
            return error

    # 첫 호출이 실패하면(키 오류 등) 남은 호출로 하루 한도를 쓰지 않습니다.
    first = run(jobs[0])
    if isinstance(first, TourApiError):
        raise first
    with ThreadPoolExecutor(WORKERS) as pool:
        results = [first, *pool.map(run, jobs[1:])]

    places: dict[str, dict] = {}
    for rows in (r for r in results if not isinstance(r, TourApiError)):
        for row in rows:
            seen = places.get(row["content_id"])
            if seen:
                seen["is_popular"] = seen["is_popular"] or row["is_popular"]
            else:
                places[row["content_id"]] = row
    if not places:
        raise TourApiError("NO_DATA")
    return Tours(list(places.values()), complete=not any(isinstance(r, TourApiError) for r in results))


def fetch_overview(content_id: str) -> str:
    items = call("detailCommon2", {"contentId": content_id})
    overview = str(items[0].get("overview") or "") if items else ""
    overview = re.sub(r"<br\s*/?>", " ", overview, flags=re.IGNORECASE)
    return re.sub(r"<[^>]*>", "", overview).strip()
