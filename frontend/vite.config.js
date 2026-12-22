import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // 개발 중에는 /api 요청을 로컬 FastAPI로 보냅니다.
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:8000' } },
})
