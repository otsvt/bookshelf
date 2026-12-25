import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { googleSearch } from './worker/google.js'

// В разработке /api/google отвечает тот же код, что и на Cloudflare.
const localApi = (key) => ({
  name: 'local-api',
  configureServer(server) {
    server.middlewares.use('/api/google', async (req, res) => {
      const request = new Request(new URL(req.originalUrl, 'http://localhost'), {
        headers: { 'sec-fetch-site': req.headers['sec-fetch-site'] ?? 'same-origin' },
      })
      const answer = await googleSearch(request, key)
      res.statusCode = answer.status
      res.setHeader('content-type', answer.headers.get('content-type'))
      res.end(await answer.text())
    })
  },
})

export default defineConfig(({ mode }) => ({
  plugins: [vue(), localApi(loadEnv(mode, process.cwd(), '').GOOGLE_KEY)],
  // Порт закреплён: браузер хранит полку отдельно для каждого адреса, и на другом порту она была бы пустой.
  server: { port: 5180, strictPort: true },
}))
