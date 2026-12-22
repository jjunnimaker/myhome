# 백엔드 기획서: FastAPI + Supabase + 익명 후기

작성일: 2026-12-22 · 버전: 1.1 (로컬 구현 완료, Supabase 연결·배포 전)

## 1. 목표

- 지금 화면([PRD.md](PRD.md))이 쓰는 데이터를 FastAPI 서버가 제공한다.
- 여행지마다 로그인 없이 **익명 한 줄 후기**를 남기고 볼 수 있다.

## 2. 정한 것

| 항목 | 결정 |
|---|---|
| 게시판 형태 | 여행지별 익명 한 줄 후기 |
| 수정·삭제 | 글 비밀번호 |
| DB | Supabase (PostgreSQL) |
| 서버 | Python FastAPI를 별도 서버에 배포 |
| 관광 API | Cloudflare 함수에서 FastAPI로 이전 |

**이번 범위에서 제외:** 회원가입·로그인, 도배 방지, 신고, 관리자 화면, 자유게시판, 찜 서버 저장(지금처럼 `localStorage`)

## 3. 구조

```
React (Cloudflare Pages) ──> FastAPI (별도 서버) ──┬──> Supabase (PostgreSQL)
                                                   └──> TourAPI (KorService2)
```

- 브라우저는 FastAPI만 부른다. DB 접속 정보와 인증키는 서버에만 둔다.
- 관광 데이터는 DB에 저장해 두고 화면에는 DB 값을 준다.

## 4. 화면에 맞춘 데이터

### 여행지 카드

`frontend/src/data/tours.js`의 `toPlace`가 읽는 이름을 그대로 써서 프론트 수정을 줄인다.

| 화면 | 응답 필드 | DB 컬럼 (`places`) |
|---|---|---|
| 찜·후기 연결 | `contentid` | `content_id` (PK, 문자열) |
| 카테고리 | `contenttypeid` | `content_type_id` |
| 지역 | `lDongRegnCd` | `ldong_regn_cd` |
| 이름 | `title` | `title` |
| 주소 | `addr1` | `addr1` |
| 전화 | `tel` | `tel` |
| 사진 | `firstimage` | `first_image` |
| 사진 저작권 | `cpyrhtDivCd` | `cpyrht_div_cd` |
| 소개 | `overview` (따로 조회) | `overview` (처음 조회할 때 저장) |
| 후기 개수 (새로 추가) | `reviewCount` | `reviews`에서 계산 |

`places`에는 이 밖에 `is_popular`(결과 0건일 때 추천), `is_active`(지금 목록에 보일지), `synced_at`(마지막 갱신 시각)을 둔다.

### 익명 후기 (`reviews`)

| 컬럼 | 형식 | 설명 |
|---|---|---|
| `id` | bigint, 자동 증가 | PK |
| `content_id` | text | `places.content_id` 참조 |
| `content` | varchar(100) | 앞뒤 공백을 뺀 1~100자 |
| `password_hash` | text | 비밀번호 해시(bcrypt). 원문은 저장하지 않고 응답에도 넣지 않는다 |
| `created_at` | timestamptz | 작성 시각 |
| `updated_at` | timestamptz, 비어 있을 수 있음 | 수정 시각 |

- 작성자 이름 없이 모두 "익명"으로 표시한다.
- 비밀번호는 4~20자다.
- 삭제하면 DB에서 바로 지운다.

## 5. API 명세

| 메서드 · 주소 | 요청 | 성공 응답 |
|---|---|---|
| `GET /api/health` | 없음 | `{"status": "ok"}` |
| `GET /api/tours` | 없음 | `{"items": [...], "popularIds": [...]}` |
| `GET /api/overview?contentId=` | 숫자 ID | `{"overview": "..."}` |
| `GET /api/places/{contentId}/reviews?cursor=&limit=20` | `limit`은 최대 50 | `{"items": [...], "nextCursor": 12}` (최신순, 더 없으면 `null`) |
| `POST /api/places/{contentId}/reviews` | `{"content", "password"}` | 201, 만든 후기 |
| `PATCH /api/reviews/{id}` | `{"content", "password"}` | 200, 수정한 후기 |
| `DELETE /api/reviews/{id}` | `{"password"}` | 204 |

후기 응답 모양:

```json
{ "id": 13, "content": "야경이 좋아요", "createdAt": "2026-12-22T10:00:00+09:00", "updatedAt": null }
```

오류는 지금 프론트가 읽는 `{"error": "코드"}` 모양으로 통일한다. FastAPI의 기본 422 응답도 이 모양으로 바꾼다.

| 상태 | 코드 | 상황 |
|---|---|---|
| 400 | `BAD_REQUEST` | 글자 수·형식이 틀림 |
| 403 | `WRONG_PASSWORD` | 비밀번호 불일치 |
| 404 | `NOT_FOUND` | 없는 여행지나 후기 |
| 502 | TourAPI 오류 코드 | 저장한 데이터도 없고 TourAPI 호출도 실패 |

## 6. 관광 데이터 갱신

규칙은 `backend/app/tour_api.py`와 `tour_service.py`에 있다.

- 지역 4곳(11, 26, 51, 50) × 종류 4개(12, 14, 15, 39)마다 최대 6곳, 인기 여행지 3곳
- 축제는 `searchFestival2`로 오늘 이후 것만
- 요청이 왔을 때 마지막 갱신이 6시간보다 오래되면 뒤에서 갱신하고, 그동안은 저장한 값을 준다. 처음 한 번만 갱신을 기다린다.
- 전부 성공했을 때만 이번 목록에 없는 곳을 `is_active = false`로 바꾼다. 행은 지우지 않아 후기가 남는다.
- 동시에 여러 요청이 와도 갱신은 한 번만 돈다.

## 7. 화면 변경

- 카드에 `후기 N` 버튼 추가. 누르면 카드 아래에 후기 목록과 작성 칸(내용, 비밀번호)이 펼쳐진다.
- 후기마다 수정·삭제 버튼. 누르면 비밀번호를 묻는다.
- 후기 내용은 React의 일반 텍스트로만 표시한다(HTML로 넣지 않는다).
- API 주소는 `VITE_API_BASE_URL`로 받는다. 개발 중에는 Vite 프록시로 `/api`를 `localhost:8000`에 보낸다.
- 서버에 연결하지 못하면 지금처럼 예시 데이터를 보여주고 후기 기능은 숨긴다.

## 8. 기술과 폴더

FastAPI, Uvicorn, Pydantic, SQLAlchemy, psycopg, httpx, bcrypt, pytest

```
backend/
  app/
    main.py        # 앱, CORS, 오류 형식
    config.py      # 환경변수
    db.py          # DB 연결
    models.py      # places, reviews
    schemas.py     # 요청·응답 모양
    tour_api.py    # TourAPI 호출과 갱신
    routers/       # tours.py, reviews.py
  sql/schema.sql   # Supabase에서 실행할 테이블 생성문
  tests/
  requirements.txt
  .env.example
```

| 환경변수 (서버) | 내용 |
|---|---|
| `TOUR_API_KEY` | 공공데이터포털 인증키(Decoding) |
| `DATABASE_URL` | Supabase 접속 문자열(연결 풀러 주소) |
| `ALLOWED_ORIGINS` | 허용할 프론트 주소 (예: Pages 주소, `http://localhost:5173`) |

## 9. 보안

- **Supabase 테이블 두 개 모두 RLS를 켜고 정책은 만들지 않는다.** 켜지 않으면 Supabase의 공개 API로 `password_hash`까지 읽히거나 글이 조작될 수 있다. FastAPI는 DB에 직접 접속하므로 영향이 없다.
- `.env`는 Git에 올리지 않는다.
- CORS는 `ALLOWED_ORIGINS`만 허용한다. CORS는 브라우저 밖의 직접 호출까지 막지는 못한다.

### 제외한 기능 때문에 남는 위험

- 시도 횟수 제한이 없어 **짧은 비밀번호는 반복 시도로 뚫릴 수 있다.**
- 도배 방지가 없어 누구나 후기를 대량으로 올릴 수 있다.
- 신고·관리자 화면이 없어 욕설이나 개인정보가 담긴 글은 **Supabase 대시보드에서 직접 지워야 한다.**

공개 배포 전에 IP별 호출 제한을 넣을지 다시 정한다.

## 10. 작업 순서

| 단계 | 할 일 | 완료 기준 |
|---|---|---|
| 1 | FastAPI 뼈대, Supabase 테이블 | `/api/health` 응답, 테이블 생성과 RLS 확인 |
| 2 | 관광 데이터 이전 | `/api/tours`, `/api/overview`가 지금 화면에서 동작 |
| 3 | 후기 API와 테스트 | 작성·조회·수정·삭제, 틀린 비밀번호 403 |
| 4 | 후기 화면 | 카드에서 작성·수정·삭제, 새로고침해도 유지 |
| 5 | 정리 | 이전 Node 중계 삭제, `frontend/`·`backend/`·`docs/` 폴더 정리 (완료) |
| 6 | 배포 | 공개 주소에서 후기 작성 확인 |

## 11. 시작 전에 필요한 것

- Supabase 프로젝트 생성, 접속 문자열을 `backend/.env`에 직접 입력

DB 설정이 없으면 관광 데이터는 서버 메모리에 두고, 후기 기능은 화면에서 숨긴다.

## 12. 아직 정하지 않은 것

| 항목 | 제안 |
|---|---|
| 서버를 올릴 곳 | Render. 무료 요금제의 절전·첫 응답 지연 조건은 가입할 때 확인 |
| 후기 길이 | 100자 |
| 작성자 표시 | 닉네임 없이 "익명" |
