import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { handleApi } from './server/tourApi.js'

// 개발 서버에서도 배포 때와 같은 /api 주소가 동작하게 합니다. 키는 .env.local에서 읽습니다.
function tourApiDev(env) {
  const cache = new Map()
  return {
    name: 'tour-api-dev',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url.startsWith('/api/')) return next()
        let result = cache.get(req.url)
        if (!result || result.expires < Date.now()) {
          result = await handleApi(`http://localhost${req.url}`, env)
          result.expires = Date.now() + (result.maxAge ?? 0) * 1000
          if (result.maxAge) cache.set(req.url, result)
        }
        res.statusCode = result.status
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.end(JSON.stringify(result.body))
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), tourApiDev(loadEnv(mode, process.cwd(), 'TOUR_'))],
}))
