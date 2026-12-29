import { json, prepareTables, sameSite, type Database, type Env } from './db.ts'

const SESSION = '__Host-shelf'
const ATTEMPT = '__Secure-shelf-login'
const YEAR = 365 * 24 * 60 * 60
const COOKIE = 'HttpOnly; Secure; SameSite=Lax'

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
const secret = () => base64url(crypto.getRandomValues(new Uint8Array(32)))
const digest = async (text: string) =>
  base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))))

function cookie(request: Request, name: string) {
  const pair = request.headers.get('cookie')?.split(/;\s*/).find((c) => c.startsWith(`${name}=`))
  return pair?.slice(name.length + 1) ?? ''
}

function redirect(location: string, ...cookies: string[]) {
  const headers = new Headers({ location, 'cache-control': 'no-store' })
  for (const c of cookies) headers.append('set-cookie', c)
  return new Response(null, { status: 302, headers })
}

const callbackOf = (request: Request) => `${new URL(request.url).origin}/api/auth/callback`
const forget = `${ATTEMPT}=; Path=/api/auth; Max-Age=0; ${COOKIE}`

export async function startLogin(request: Request, env: Env) {
  if (!env.DB || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return redirect('/#sync=unavailable')
  const state = secret()
  const verifier = secret()
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: callbackOf(request),
    response_type: 'code',
    scope: 'openid',
    prompt: 'select_account',
    state,
    code_challenge: await digest(verifier),
    code_challenge_method: 'S256',
  }).toString()
  return redirect(url.href, `${ATTEMPT}=${state}.${verifier}; Path=/api/auth; Max-Age=600; ${COOKIE}`)
}

async function googleAccount(request: Request, env: Env, code: string, verifier: string) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID!,
      client_secret: env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: callbackOf(request),
      grant_type: 'authorization_code',
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new Error(`Google answered ${res.status}`)
  const { id_token } = (await res.json()) as { id_token: string }
  const claims = JSON.parse(atob(id_token.split('.')[1]!.replaceAll('-', '+').replaceAll('_', '/'))) as {
    iss: string
    aud: string
    sub: string
  }
  const trusted = ['https://accounts.google.com', 'accounts.google.com'].includes(claims.iss)
  if (!trusted || claims.aud !== env.GOOGLE_CLIENT_ID || !claims.sub) throw new Error('Unexpected Google token')
  return claims.sub
}

async function openSession(db: Database, google: string) {
  await prepareTables(db)
  const token = secret()
  const now = Date.now()
  await db.batch([
    db.prepare('INSERT INTO users (id, google) VALUES (?1, ?2) ON CONFLICT (google) DO NOTHING').bind(crypto.randomUUID(), google),
    db.prepare('DELETE FROM sessions WHERE expires < ?1').bind(now),
    db.prepare('INSERT INTO sessions (token, user, expires) SELECT ?1, id, ?2 FROM users WHERE google = ?3')
      .bind(await digest(token), now + YEAR * 1000, google),
  ])
  return token
}

export async function finishLogin(request: Request, env: Env) {
  const params = new URL(request.url).searchParams
  const [state, verifier] = cookie(request, ATTEMPT).split('.')
  if (params.get('error') === 'access_denied') return redirect('/', forget)
  const code = params.get('code')
  if (!env.DB || !code || !state || !verifier || params.get('state') !== state) return redirect('/#sync=failed', forget)
  try {
    const token = await openSession(env.DB, await googleAccount(request, env, code, verifier))
    return redirect('/#sync=on', forget, `${SESSION}=${token}; Path=/; Max-Age=${YEAR}; ${COOKIE}`)
  } catch (e) {
    console.error(e instanceof Error ? e.message : 'Login failed')
    return redirect('/#sync=failed', forget)
  }
}

export async function currentUser(request: Request, db: Database) {
  const token = cookie(request, SESSION)
  if (!token) return null
  const row = await db.prepare('SELECT user FROM sessions WHERE token = ?1 AND expires > ?2')
    .bind(await digest(token), Date.now()).first<{ user: string }>()
  return row?.user ?? null
}

export async function logout(request: Request, env: Env) {
  if (request.method !== 'POST' || !sameSite(request)) return json({ error: 'forbidden' }, 403)
  const token = cookie(request, SESSION)
  if (env.DB && token) await env.DB.prepare('DELETE FROM sessions WHERE token = ?1').bind(await digest(token)).run()
  return json({ ok: true }, 200, { 'set-cookie': `${SESSION}=; Path=/; Max-Age=0; ${COOKIE}` })
}
