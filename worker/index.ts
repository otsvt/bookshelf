import { googleSearch } from './google.ts'

interface Env {
  GOOGLE_KEY?: string
}

export default {
  fetch(request: Request, env: Env): Response | Promise<Response> {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/google') return googleSearch(request, env.GOOGLE_KEY)
    return new Response('Not found', { status: 404 })
  },
}
