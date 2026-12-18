import { getConnInfo } from '@hono/node-server/conninfo'
import { Hono, type Context, type Next } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { cors } from 'hono/cors'
import { HTTPException } from 'hono/http-exception'
import { logger } from 'hono/logger'
import { secureHeaders } from 'hono/secure-headers'
import { CLIENT_IP_HEADER, createAuth, migrateAuth, trustedOrigins, type AuthOptions } from './auth.ts'
import type { Db } from './db.ts'
import { Limiter, clientIp, tooMany } from './security.ts'

export type AppOptions = AuthOptions & { trustProxy?: boolean; log?: boolean }

export type Env = { Variables: { userId: string } }

function peerAddress(c: Context) {
  try {
    return getConnInfo(c).remote.address ?? '127.0.0.1'
  } catch {
    return '127.0.0.1' // app.request() in tests has no socket
  }
}

const tooLarge = (c: Context) => c.json({ error: 'Request too large' }, 413)

export async function createApp(db: Db, options: AppOptions = {}) {
  const auth = createAuth(db, options)
  await migrateAuth(auth)
  const authContext = await auth.$context
  const signInFailures = new Limiter(10, 15 * 60_000)
  const apiCalls = new Limiter(120, 60_000)

  const app = new Hono<Env>()
  if (options.log !== false) app.use(logger())
  app.use(secureHeaders())
  app.use(
    '/api/*',
    cors({
      origin: trustedOrigins(options.origins),
      credentials: true,
      allowHeaders: ['Content-Type', 'Authorization', 'expo-origin'],
      allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      exposeHeaders: ['set-auth-token', 'X-Retry-After'],
      maxAge: 600,
    }),
  )

  app.get('/api/health', (c) => c.json({ ok: true, db: db.isOpen }))

  app.use('/api/auth/*', bodyLimit({ maxSize: 16 * 1024, onError: tooLarge }))

  // Per account brake on password guessing from many addresses (Better Auth limits per address only).
  app.post('/api/auth/sign-in/email', async (c, next) => {
    const body = await c.req.raw.clone().json().catch(() => null)
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
    const wait = signInFailures.retryAfter(email)
    if (wait) return tooMany(c, wait)
    await next()
    if (c.res.status === 401) signInFailures.hit(email)
    else if (c.res.ok) signInFailures.reset(email)
  })

  app.on(['GET', 'POST'], '/api/auth/*', (c) => {
    const headers = new Headers(c.req.raw.headers)
    headers.set(CLIENT_IP_HEADER, clientIp(peerAddress(c), c.req.raw.headers, options.trustProxy ?? false))
    return auth.handler(new Request(c.req.raw, { headers }))
  })

  const requireUser = async (c: Context<Env>, next: Next) => {
    if (c.req.method !== 'GET' && !c.req.header('authorization') && c.req.header('cookie')) {
      const origin = c.req.header('origin') ?? c.req.header('expo-origin')
      if (!origin || !authContext.isTrustedOrigin(origin)) throw new HTTPException(403, { message: 'Invalid origin' })
    }
    const session = await auth.api.getSession({ headers: c.req.raw.headers })
    if (!session) throw new HTTPException(401, { message: 'Unauthorized' })
    const wait = apiCalls.retryAfter(session.user.id)
    if (wait) return tooMany(c, wait)
    apiCalls.hit(session.user.id)
    c.set('userId', session.user.id)
    await next()
  }

  app.get('/api/me', requireUser, (c) => {
    const user = db.prepare('SELECT id, email, name FROM "user" WHERE id = ?').get(c.get('userId'))
    return c.json(user)
  })

  app.delete('/api/me', requireUser, async (c) => {
    const userId = c.get('userId')
    db.prepare('DELETE FROM household_members WHERE user_id = ?').run(userId)
    await authContext.internalAdapter.deleteUser(userId)
    return c.json({ ok: true })
  })

  app.notFound((c) => c.json({ error: 'Not found' }, 404))
  app.onError((error, c) => {
    if (error instanceof HTTPException) return c.json({ error: error.message }, error.status)
    console.error(error)
    return c.json({ error: 'Internal server error' }, 500)
  })

  return app
}
