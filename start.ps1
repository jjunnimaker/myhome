# 백엔드(8000)와 프론트엔드(5173)를 각각 새 창에서 띄웁니다. 끌 때는 각 창에서 Ctrl + C.
$root = $PSScriptRoot
Start-Process powershell -WorkingDirectory "$root\backend" -ArgumentList '-NoExit', '-Command', '.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000'
Start-Process powershell -WorkingDirectory "$root\frontend" -ArgumentList '-NoExit', '-Command', 'npm run dev'
