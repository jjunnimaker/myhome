"""화면에 {"error": "코드"}로 전달되는 오류."""

from starlette.exceptions import HTTPException


def api_error(status: int, code: str) -> HTTPException:
    return HTTPException(status_code=status, detail=code)
