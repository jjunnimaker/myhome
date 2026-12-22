"""여행지별 익명 한 줄 후기."""

from datetime import datetime, timezone

import bcrypt
from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_session
from app.errors import api_error
from app.models import Place, Review
from app.schemas import ReviewDelete, ReviewOut, ReviewPage, ReviewWrite

router = APIRouter(prefix="/api")


def _checked(session: Session, review_id: int, password: str) -> Review:
    review = session.get(Review, review_id)
    if review is None:
        raise api_error(404, "NOT_FOUND")
    if not bcrypt.checkpw(password.encode(), review.password_hash.encode()):
        raise api_error(403, "WRONG_PASSWORD")
    return review


@router.get("/places/{content_id}/reviews", response_model=ReviewPage)
def list_reviews(
    content_id: str,
    cursor: int | None = Query(None, ge=1),
    limit: int = Query(20, ge=1, le=50),
    session: Session = Depends(get_session),
):
    if session.get(Place, content_id) is None:
        raise api_error(404, "NOT_FOUND")
    query = select(Review).where(Review.content_id == content_id).order_by(Review.id.desc()).limit(limit + 1)
    if cursor:
        query = query.where(Review.id < cursor)
    rows = session.scalars(query).all()
    items = rows[:limit]
    return ReviewPage(
        items=[ReviewOut.model_validate(r) for r in items],
        next_cursor=items[-1].id if len(rows) > limit else None,
    )


@router.post("/places/{content_id}/reviews", status_code=201, response_model=ReviewOut)
def create_review(content_id: str, body: ReviewWrite, session: Session = Depends(get_session)):
    if session.get(Place, content_id) is None:
        raise api_error(404, "NOT_FOUND")
    review = Review(
        content_id=content_id,
        content=body.content,
        password_hash=bcrypt.hashpw(body.password.encode(), bcrypt.gensalt()).decode(),
    )
    session.add(review)
    session.commit()
    session.refresh(review)
    return review


@router.patch("/reviews/{review_id}", response_model=ReviewOut)
def update_review(review_id: int, body: ReviewWrite, session: Session = Depends(get_session)):
    review = _checked(session, review_id, body.password)
    review.content = body.content
    review.updated_at = datetime.now(timezone.utc)
    session.commit()
    session.refresh(review)
    return review


@router.delete("/reviews/{review_id}", status_code=204)
def delete_review(review_id: int, body: ReviewDelete, session: Session = Depends(get_session)):
    session.delete(_checked(session, review_id, body.password))
    session.commit()
    return Response(status_code=204)
