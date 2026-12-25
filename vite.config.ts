import { defineConfig, loadEnv, type Plugin } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { googleSearch } from './worker/google.ts'

// In development /api/google is served by the same code as on Cloudflare.
const localApi = (key?: string): Plugin => ({
  name: 'local-api',
  configureServer(server) {
    server.middlewares.use('/api/google', async (req, res) => {
      const request = new Request(new URL(req.originalUrl ?? '/', 'http://localhost'), {
        headers: { 'sec-fetch-site': String(req.headers['sec-fetch-site'] ?? 'same-origin') },
      })
      const answer = await googleSearch(request, key)
      res.statusCode = answer.status
      res.setHeader('content-type', answer.headers.get('content-type') ?? 'application/json')
      res.end(await answer.text())
    })
  },
})

export default defineConfig(({ mode }) => ({
  plugins: [vue(), tailwindcss(), localApi(loadEnv(mode, process.cwd(), '').GOOGLE_KEY)],
  // Fixed port: the browser keeps a separate shelf per origin, so another port would show an empty one.
  server: { port: 5180, strictPort: true },
}))
