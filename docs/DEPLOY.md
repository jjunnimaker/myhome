# 배포 안내

작성일: 2026-12-22 · **아직 배포하지 않았습니다.** 로컬 실행은 [../README.md](../README.md)를 봅니다.

순서: Supabase → 백엔드 → 프론트엔드

## 1. Supabase

[../backend/README.md](../backend/README.md)대로 테이블을 만들고 확인합니다.

## 2. 백엔드 (FastAPI)

Render 같은 Python 서버에 올립니다. 화면의 이름과 요금 조건은 가입할 때 확인하세요.

| 항목 | 값 |
|---|---|
| Root Directory | `backend` |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| 환경변수 | `TOUR_API_KEY`, `DATABASE_URL`, `ALLOWED_ORIGINS`(프론트 주소) |

## 3. 프론트엔드 (Cloudflare Pages)

| 항목 | 값 |
|---|---|
| Root directory | `frontend` |
| Framework preset | `React (Vite)` |
| Build command | `npm run build` |
| Build output directory | `dist` |
| 환경변수 | `VITE_API_BASE_URL` = 백엔드 주소 (끝에 `/` 없이) |

## 공개 전에 확인

도배 방지와 비밀번호 시도 제한이 없습니다. [BACKEND.md](BACKEND.md)의 "제외한 기능 때문에 남는 위험"을 확인하세요.
