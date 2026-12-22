# 이번 주말 어디 갈까?

국내 여행지를 둘러보고 익명 한 줄 후기를 남기는 웹서비스입니다.

```
frontend/   React + Vite 화면
backend/    FastAPI 서버 (TourAPI 연동, 후기)
docs/       기획·설계 문서
```

## 로컬에서 실행

처음 한 번:

```powershell
npm --prefix frontend install
```

[backend/README.md](backend/README.md)를 따라 가상환경을 만들고 `backend/.env`를 채웁니다.

서버 두 개 실행:

```powershell
powershell -ExecutionPolicy Bypass -File start.ps1
```

- 화면: http://localhost:5173
- API 문서: http://localhost:8000/docs
- TourAPI 미리보기: http://localhost:5173/api-preview.html

## 문서

- [화면 기획](docs/PRD.md)
- [백엔드 기획](docs/BACKEND.md)
- [테이블 설계](docs/DATABASE.md)
- [배포 안내](docs/DEPLOY.md)
