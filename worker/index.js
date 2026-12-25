import { googleSearch } from './google.js'

export default {
  fetch(request, env) {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/google') return googleSearch(request, env.GOOGLE_KEY)
    return new Response('Not found', { status: 404 })
  },
}
