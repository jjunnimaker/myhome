"""테이블 모양. 실제 생성은 sql/schema.sql로 합니다."""

from datetime import datetime

from sqlalchemy import BigInteger, DateTime, ForeignKey, Identity, Integer, String, Text, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Place(Base):
    __tablename__ = "places"

    content_id: Mapped[str] = mapped_column(Text, primary_key=True)
    content_type_id: Mapped[str] = mapped_column(Text)
    ldong_regn_cd: Mapped[str] = mapped_column(Text)
    title: Mapped[str] = mapped_column(Text)
    addr1: Mapped[str] = mapped_column(Text, default="")
    tel: Mapped[str] = mapped_column(Text, default="")
    first_image: Mapped[str] = mapped_column(Text, default="")
    cpyrht_div_cd: Mapped[str] = mapped_column(Text, default="")
    overview: Mapped[str | None] = mapped_column(Text)
    is_popular: Mapped[bool] = mapped_column(default=False)
    is_active: Mapped[bool] = mapped_column(default=True)
    synced_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Review(Base):
    __tablename__ = "reviews"

    id: Mapped[int] = mapped_column(
        BigInteger().with_variant(Integer, "sqlite"),  # sqlite는 테스트에서만 씁니다.
        Identity(always=True),
        primary_key=True,
    )
    content_id: Mapped[str] = mapped_column(ForeignKey("places.content_id"))
    content: Mapped[str] = mapped_column(String(100))
    password_hash: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
