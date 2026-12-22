# 백엔드 (FastAPI)

기획: [../docs/BACKEND.md](../docs/BACKEND.md)

명령은 `backend` 폴더의 PowerShell에서 실행합니다.

## 처음 한 번

```powershell
python -m venv .venv
```

```powershell
.venv\Scripts\python -m pip install -r requirements.txt
```

`.env.example`을 `.env`로 복사하고 값을 채웁니다. `.env`는 Git에 올라가지 않습니다.

## Supabase 테이블 만들기

1. https://supabase.com 에서 프로젝트를 만들고 DB 비밀번호를 정합니다.
2. SQL Editor에 [sql/schema.sql](sql/schema.sql) 전체를 붙여넣고 Run 합니다.
3. `Connect` 화면의 `Session pooler` 주소를 `.env`의 `DATABASE_URL`에 넣습니다.
4. 확인합니다.

```powershell
.venv\Scripts\python -m app.check_db
```

## 실행과 테스트

```powershell
.venv\Scripts\python -m uvicorn app.main:app --reload
```

http://localhost:8000/api/health , API 문서는 http://localhost:8000/docs

```powershell
.venv\Scripts\python -m pytest
```
