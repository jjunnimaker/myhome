# 데이터베이스 테이블 설계서

작성일: 2026-12-22 · DB: Supabase (PostgreSQL) · 기획: [BACKEND.md](BACKEND.md)

실제 생성문은 [backend/sql/schema.sql](../backend/sql/schema.sql), Python 모델은 [backend/app/models.py](../backend/app/models.py)입니다. 테이블을 바꿀 때는 이 문서와 두 파일을 함께 고칩니다.

## 1. 전체 구조

```mermaid
erDiagram
    places ||--o{ reviews : "후기가 달림"
    places {
        text content_id PK
        text content_type_id
        text ldong_regn_cd
        text title
        text addr1
        text tel
        text first_image
        text cpyrht_div_cd
        text overview
        boolean is_popular
        boolean is_active
        timestamptz synced_at
    }
    reviews {
        bigint id PK
        text content_id FK
        varchar content
        text password_hash
        timestamptz created_at
        timestamptz updated_at
    }
```

| 테이블 | 담는 것 | 채우는 곳 |
|---|---|---|
| `places` | TourAPI에서 가져온 여행지 | 서버의 갱신 작업 |
| `reviews` | 여행지별 익명 한 줄 후기 | 사용자 |

여행지 하나에 후기가 0개 이상 달립니다.

## 2. `places` (여행지)

| 컬럼 | 형식 | 빈 값(NULL) | 기본값 | 설명 | TourAPI 필드 |
|---|---|---|---|---|---|
| `content_id` | text | 불가 | 없음 | **PK.** 여행지 번호 | `contentid` |
| `content_type_id` | text | 불가 | 없음 | 종류 코드 | `contenttypeid` |
| `ldong_regn_cd` | text | 불가 | 없음 | 법정동 시도 코드 | `lDongRegnCd` |
| `title` | text | 불가 | 없음 | 이름 | `title` |
| `addr1` | text | 불가 | `''` | 주소 | `addr1` |
| `tel` | text | 불가 | `''` | 전화번호 | `tel` |
| `first_image` | text | 불가 | `''` | 대표 사진 주소 | `firstimage` |
| `cpyrht_div_cd` | text | 불가 | `''` | 사진 저작권 유형 | `cpyrhtDivCd` |
| `overview` | text | **가능** | 없음 | 소개. NULL이면 아직 조회하지 않음, `''`이면 소개가 없음 | `overview` |
| `is_popular` | boolean | 불가 | `false` | 결과가 0건일 때 추천할 곳 | 없음 |
| `is_active` | boolean | 불가 | `true` | 지금 목록에 보일지 | 없음 |
| `synced_at` | timestamptz | 불가 | `now()` | 마지막으로 가져온 시각. 갱신할 때 서버가 새로 씀 | 없음 |

### 코드 값

| `ldong_regn_cd` | 지역 | | `content_type_id` | 종류 |
|---|---|---|---|---|
| `11` | 서울 | | `12` | 관광지 |
| `26` | 부산 | | `14` | 문화시설 |
| `51` | 강원 | | `15` | 축제공연행사 |
| `50` | 제주 | | `39` | 음식점 |

코드 이름은 화면에서 바꿔 보여주므로 따로 테이블을 만들지 않습니다.

### `cpyrht_div_cd`

| 값 | 뜻 |
|---|---|
| `Type1` | 공공누리 제1유형: 출처 표시 |
| `Type3` | 공공누리 제3유형: 출처 표시, 변경 금지(화면에서 자르지 않음) |

## 3. `reviews` (익명 후기)

| 컬럼 | 형식 | 빈 값(NULL) | 기본값 | 설명 |
|---|---|---|---|---|
| `id` | bigint | 불가 | 자동 증가 | **PK.** 직접 값을 넣을 수 없음 |
| `content_id` | text | 불가 | 없음 | **FK** → `places.content_id` |
| `content` | varchar(100) | 불가 | 없음 | 후기 내용. 공백만 있으면 거부 |
| `password_hash` | text | 불가 | 없음 | 비밀번호 해시(bcrypt) |
| `created_at` | timestamptz | 불가 | `now()` | 작성 시각 |
| `updated_at` | timestamptz | **가능** | 없음 | 수정 시각. 수정한 적 없으면 NULL |

- 작성자 이름, IP 같은 개인을 알아볼 정보는 저장하지 않습니다.
- 비밀번호 원문은 저장하지 않고, `password_hash`는 API 응답에 넣지 않습니다.
- 비밀번호 4~20자 제한과 앞뒤 공백·줄바꿈 제거는 서버가 처리합니다(DB 검사는 공백 문자만 걸러냅니다).

## 4. 관계와 삭제 규칙

| 상황 | 처리 |
|---|---|
| 후기 삭제 | 행을 바로 지움 (복구 기능 없음) |
| 여행지가 목록에서 빠짐(끝난 축제 등) | 지우지 않고 `is_active = false`. 후기는 남음 |
| 후기가 있는 여행지를 지우려 함 | DB가 거부함 (`on delete` 설정 없음) |
| 없는 여행지에 후기 작성 | DB가 거부함 |

## 5. 인덱스

| 이름 | 대상 | 용도 |
|---|---|---|
| `places_pkey` | `places (content_id)` | 여행지 하나 찾기 |
| `reviews_pkey` | `reviews (id)` | 후기 수정·삭제 |
| `reviews_place_latest` | `reviews (content_id, id desc)` | 여행지별 최신 후기, 후기 개수 |

`places`는 수십~수백 건 규모라 지역·종류 인덱스를 두지 않습니다. 필터는 화면에서 합니다.

## 6. 접근 권한 (RLS)

두 테이블 모두 **RLS를 켜고 정책을 만들지 않습니다.**

| 접근 경로 | 읽기·쓰기 |
|---|---|
| Supabase 공개 API (`anon`, `authenticated`) | 모두 불가 |
| FastAPI (DB 직접 접속, 테이블 소유자) | 가능 |
| Supabase 대시보드 | 가능 (문제 글 직접 삭제) |

Supabase의 `service_role` 키는 RLS를 건너뜁니다. 이 프로젝트에서는 쓰지 않고, 밖에 노출하지 않습니다.

## 7. API와 쿼리

| API | 하는 일 |
|---|---|
| `GET /api/tours` | `is_active`인 여행지 + 여행지별 후기 개수 |
| `GET /api/overview` | `overview` 읽기. NULL이면 TourAPI에서 받아 저장 |
| `GET /api/places/{contentId}/reviews` | 최신순. `cursor`가 있으면 `id < cursor` |
| `POST /api/places/{contentId}/reviews` | 후기 추가 |
| `PATCH /api/reviews/{id}` | 비밀번호 확인 후 `content`, `updated_at` 수정 |
| `DELETE /api/reviews/{id}` | 비밀번호 확인 후 삭제 |

후기 목록 예시:

```sql
select id, content, created_at, updated_at
from reviews
where content_id = :content_id
  and (cast(:cursor as bigint) is null or id < :cursor)
order by id desc
limit :limit;
```

## 8. 화면 데이터 중 DB에 없는 것

| 데이터 | 있는 곳 |
|---|---|
| 찜 목록 | 브라우저 `localStorage`의 `favorites` |
| 지역·종류 이름 | [frontend/src/data/tours.js](../frontend/src/data/tours.js) |
| 예시 여행지 12곳 | [frontend/src/data/mockTours.json](../frontend/src/data/mockTours.json) |

## 9. 나중에 기능을 넣는다면

지금은 만들지 않습니다.

| 기능 | 필요한 변경 |
|---|---|
| 신고 | `reports` 테이블, `reviews.is_hidden` 컬럼 |
| 도배·비밀번호 반복 시도 제한 | 시도 기록 저장(테이블 또는 메모리) |
| 닉네임 | `reviews.nickname` 컬럼 |
| 찜 서버 저장 | `favorites` 테이블 |
