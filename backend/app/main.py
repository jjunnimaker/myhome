"""FastAPI 앱. 실행: uvicorn app.main:app --reload"""

import logging
from http import HTTPStatus

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError
from starlette.exceptions import HTTPException

from app.config import settings
from app.routers import reviews, tours

app = FastAPI(title="주말 여행지 API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Content-Type"],
)


# 오류는 프론트가 읽는 {"error": "코드"} 모양으로 통일합니다.
@app.exception_handler(HTTPException)
async def http_error(_: Request, exc: HTTPException) -> JSONResponse:
    default = HTTPStatus(exc.status_code)
    # detail에 직접 정한 코드(예: WRONG_PASSWORD)가 있으면 그대로 씁니다.
    code = default.name if exc.detail == default.phrase else exc.detail
    return JSONResponse({"error": code}, status_code=exc.status_code, headers=exc.headers)


# 요청 내용(비밀번호 등)이 응답에 되돌아가지 않도록 코드만 보냅니다.
@app.exception_handler(RequestValidationError)
async def validation_error(_: Request, __: RequestValidationError) -> JSONResponse:
    return JSONResponse({"error": "BAD_REQUEST"}, status_code=400)


@app.exception_handler(SQLAlchemyError)
async def database_error(_: Request, exc: SQLAlchemyError) -> JSONResponse:
    logging.getLogger("uvicorn.error").error("DB 오류: %s", type(exc).__name__)
    return JSONResponse({"error": "DB_UNAVAILABLE"}, status_code=503)


app.include_router(tours.router)
app.include_router(reviews.router)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
