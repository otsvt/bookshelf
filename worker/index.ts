import { finishLogin, logout, startLogin } from './auth.ts'
import type { Env } from './db.ts'
import { googleSearch } from './google.ts'
import { sync } from './sync.ts'

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    switch (new URL(request.url).pathname) {
      case '/api/google': return googleSearch(request, env.GOOGLE_KEY)
      case '/api/auth/google': return startLogin(request, env)
      case '/api/auth/callback': return finishLogin(request, env)
      case '/api/auth/out': return logout(request, env)
      case '/api/sync': return sync(request, env)
      default: return new Response('Not found', { status: 404 })
    }
  },
}
