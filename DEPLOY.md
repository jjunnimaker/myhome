# Cloudflare 배포 안내

작성일: 2026-12-21 · 오늘 목표: 프론트엔드를 Cloudflare에 올리기

## 현재 상태

- PRD([PRD.md](PRD.md))대로 화면을 만들었고, 내 컴퓨터에서 확인했습니다.
  - [x] 지역·카테고리 필터
  - [x] 검색
  - [x] 결과 0건이면 안내 문구와 인기 여행지 3곳
  - [x] 이미지가 없거나 실패하면 아이콘
  - [x] 새로고침해도 찜 유지
- 아직 GitHub에 올리지 않았고, Cloudflare에도 배포하지 않았습니다.

## 내 컴퓨터에서 실행

```powershell
npm run dev
```

http://localhost:5173 을 엽니다. 끌 때는 `Ctrl + C`를 누릅니다.

## 관광 API 인증키

- **내 컴퓨터:** `.env.local`의 `TOUR_API_KEY=` 뒤에 공공데이터포털의 일반 인증키(Decoding)를 붙여넣고 저장합니다. 이 파일은 Git에 올라가지 않습니다.
- **Cloudflare:** 프로젝트의 `Settings` → `Variables and Secrets`에서 `TOUR_API_KEY`를 `Secret`으로 추가한 뒤 다시 배포합니다.
- 키가 없거나 호출이 실패하면 화면에 안내 문구와 함께 예시 데이터가 나옵니다.
- `/api` 주소는 [functions/api](functions/api)의 Pages Functions가 처리합니다. `npm run preview`에서는 동작하지 않습니다.

## 배포 순서

### 1. GitHub에 올리기

`myhome` 폴더에서 한 줄씩 실행합니다.

```powershell
git add -A
```

```powershell
git commit -m "Add weekend travel page"
```

```powershell
git push
```

### 2. Cloudflare 로그인

https://dash.cloudflare.com 에서 가입하거나 로그인합니다.

### 3. 저장소 연결

`Workers & Pages` → `Create application` → 아래쪽의 Pages `Get started` → `Import an existing Git repository` → GitHub 인증 → `myhome` 선택 → `Begin setup`

### 4. 설정 입력

| 항목 | 값 |
|---|---|
| Production branch | `main` |
| Framework preset | `React (Vite)` |
| Build command | `npm run build` |
| Build output directory | `dist` |

`Save and Deploy`를 누릅니다. 끝나면 누구나 볼 수 있는 주소가 생깁니다.

## 참고

- 배포 전에 [src/data/mockTours.json](src/data/mockTours.json)의 가상 정보(전화번호, 주소, 소개 문구)가 맞는지 확인합니다.
- Cloudflare는 새 프로젝트에 Workers 방식을 권합니다. 이 안내는 더 간단한 Pages 방식입니다.
- 화면의 버튼 이름은 바뀔 수 있습니다. 공식 안내: https://developers.cloudflare.com/pages/get-started/git-integration/
