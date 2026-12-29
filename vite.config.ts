import { defineConfig, loadEnv, type Plugin } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import type { Env } from './worker/db.ts'
import worker from './worker/index.ts'

const localApi = (keys: Record<string, string>): Plugin => ({
  name: 'local-api',
  apply: 'serve',
  async configureServer(server) {
    const { getPlatformProxy } = await import('wrangler')
    const { env, dispose } = await getPlatformProxy<Env & Record<string, unknown>>()
    server.httpServer?.on('close', dispose)
    server.middlewares.use('/api', async (req, res) => {
      const chunks: Buffer[] = []
      for await (const chunk of req) chunks.push(chunk)
      const request = new Request(new URL(req.originalUrl ?? '/', `http://${req.headers.host}`), {
        method: req.method,
        headers: Object.entries(req.headers).map(([k, v]) => [k, String(v)] as [string, string]),
        body: chunks.length ? Buffer.concat(chunks) : undefined,
      })
      const answer = await worker.fetch(request, { ...env, ...keys })
      res.statusCode = answer.status
      answer.headers.forEach((value, name) => name === 'set-cookie' || res.setHeader(name, value))
      const cookies = answer.headers.getSetCookie()
      if (cookies.length) res.setHeader('set-cookie', cookies)
      res.end(Buffer.from(await answer.arrayBuffer()))
    })
  },
})

export default defineConfig(({ mode }) => ({
  plugins: [vue(), tailwindcss(), localApi(loadEnv(mode, process.cwd(), 'GOOGLE_'))],
  server: { port: 5180, strictPort: true },
}))
