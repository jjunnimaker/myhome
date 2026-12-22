"""TourAPI는 가짜로, DB는 메모리 sqlite로 바꿔 API를 확인합니다."""

from dataclasses import replace

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app import config, db, tour_api, tour_service
from app.main import app
from app.models import Base, Place, Review

client = TestClient(app)


def fake_call(path, params):
    if path == "detailCommon2":
        return [{"overview": '가<br />나 <a href="x">링크</a>'}]
    if path == "searchKeyword2":
        return [{"contentid": "100", "title": params["keyword"], "lDongRegnCd": "11"}]
    if path == "searchFestival2":
        return []
    region, kind = params["lDongRegnCd"], params["contentTypeId"]
    return [{"contentid": region + kind, "title": "t", "lDongRegnCd": region, "contenttypeid": kind}]


@pytest.fixture(autouse=True)
def fresh(monkeypatch):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    settings = replace(config.settings, database_url="sqlite://", tour_api_key="secret-key")
    for module in (db, tour_service, tour_api):
        monkeypatch.setattr(module, "settings", settings)
    for module in (db, tour_service):
        monkeypatch.setattr(module, "get_engine", lambda: engine)
    monkeypatch.setattr(tour_api, "call", fake_call)
    tour_service.state.next_sync = None
    tour_service.state.places = {}
    return engine


def add(content="좋아요", password="1234"):
    client.get("/api/tours")
    return client.post("/api/places/100/reviews", json={"content": content, "password": password})


def test_tours_are_saved_with_review_counts(fresh):
    add()
    body = client.get("/api/tours").json()
    assert body["reviewsEnabled"] is True
    assert body["popularIds"] == ["100"]
    assert next(i for i in body["items"] if i["contentid"] == "100")["reviewCount"] == 1
    with Session(fresh) as session:
        assert len(session.scalars(select(Place)).all()) == len(body["items"])


def test_partial_sync_does_not_hide_places(fresh, monkeypatch):
    client.get("/api/tours")
    total = len(client.get("/api/tours").json()["items"])

    def flaky(path, params):
        if params.get("lDongRegnCd") == "26":
            raise tour_api.TourApiError("API_UNREACHABLE")
        return fake_call(path, params)

    monkeypatch.setattr(tour_api, "call", flaky)
    tour_service.state.next_sync = None
    tour_service.sync_if_stale()
    assert len(client.get("/api/tours").json()["items"]) == total


def test_bad_key_is_reported_without_the_key(monkeypatch):
    def fail(path, params):
        raise tour_api.TourApiError("SERVICE_KEY_IS_NOT_REGISTERED_ERROR")

    monkeypatch.setattr(tour_api, "call", fail)
    response = client.get("/api/tours")
    assert response.status_code == 502
    assert response.json() == {"error": "SERVICE_KEY_IS_NOT_REGISTERED_ERROR"}


def test_overview_only_for_known_places():
    client.get("/api/tours")
    assert client.get("/api/overview?contentId=100").json() == {"overview": "가 나 링크"}
    assert client.get("/api/overview?contentId=999").status_code == 404
    assert client.get("/api/overview?contentId=abc").json() == {"error": "BAD_REQUEST"}


def test_review_lifecycle(fresh):
    created = add("  야경이\n좋아요  ")
    assert created.status_code == 201
    review = created.json()
    assert review["content"] == "야경이 좋아요" and review["updatedAt"] is None
    assert "password" not in created.text
    with Session(fresh) as session:
        assert session.get(Review, review["id"]).password_hash != "1234"

    url = f"/api/reviews/{review['id']}"
    wrong = client.patch(url, json={"content": "x", "password": "0000"})
    assert wrong.status_code == 403 and wrong.json() == {"error": "WRONG_PASSWORD"}
    edited = client.patch(url, json={"content": "수정", "password": "1234"}).json()
    assert edited["content"] == "수정" and edited["updatedAt"]
    assert client.request("DELETE", url, json={"password": "0000"}).status_code == 403
    assert client.request("DELETE", url, json={"password": "1234"}).status_code == 204
    assert client.get("/api/places/100/reviews").json() == {"items": [], "nextCursor": None}


def test_review_validation_and_paging():
    assert add("   ").status_code == 400
    assert add("가" * 101).status_code == 400
    assert add(password="123").json() == {"error": "BAD_REQUEST"}
    assert client.post("/api/places/nope/reviews", json={"content": "a", "password": "1234"}).status_code == 404
    for n in range(3):
        add(str(n))
    first = client.get("/api/places/100/reviews?limit=2").json()
    assert [i["content"] for i in first["items"]] == ["2", "1"]
    second = client.get(f"/api/places/100/reviews?limit=2&cursor={first['nextCursor']}").json()
    assert [i["content"] for i in second["items"]] == ["0"] and second["nextCursor"] is None


def test_without_database(monkeypatch):
    settings = replace(config.settings, database_url="", tour_api_key="k")
    for module in (db, tour_service, tour_api):
        monkeypatch.setattr(module, "settings", settings)
    body = client.get("/api/tours").json()
    assert body["reviewsEnabled"] is False and body["items"]
    assert client.get("/api/places/100/reviews").json() == {"error": "DB_NOT_CONFIGURED"}
