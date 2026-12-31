import type { SupportConfig } from '@mxgi/app-kit/server'
import { getConnInfo } from '@hono/node-server/conninfo'
import { zValidator } from '@hono/zod-validator'
import { Hono, type Context, type Next } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { cors } from 'hono/cors'
import { HTTPException } from 'hono/http-exception'
import { logger } from 'hono/logger'
import { secureHeaders } from 'hono/secure-headers'
import { z } from 'zod'
import { KINDS } from '../../shared/sync.ts'
import { AiError, buddy, estimate, readLabel, transcribe } from './ai.ts'
import { createVerifier, type AuthConfig } from './auth.ts'
import type { Db } from './db.ts'
import { createInvite, deleteUser, ensureUser, joinHousehold, members, setName, sync } from './households.ts'
import { chefkochRecipe, discover } from './chefkoch.ts'
import { productByBarcode, searchProducts } from './products.ts'
import { createToken, deleteToken, readList, tokenInfo, tokenKind, userForToken, writeList, type TokenKind } from './integration.ts'
import { readImage } from './images.ts'
import { challenge, createMcp, metadataPath, originAllowed, protectedResourceMetadata } from './mcp.ts'
import type { Net } from './net.ts'
import { importRecipe } from './recipeImport.ts'
import { Limiter, clientIp, tooMany } from '@mxgi/app-kit/server'
import { supportRoutes } from './support.ts'

export type AppOptions = {
  auth: AuthConfig
  /** Public address of the server (image links, MCP metadata). */
  publicUrl?: string
  /** Permissions of the MCP resource in Logto, advertised to agents. */
  mcpScopes?: string[]
  trustProxy?: boolean
  log?: boolean
  origins?: string[]
  support?: SupportConfig
  /** Outgoing requests (tests replace DNS and fetch). */
  net?: Net
}

export type Env = { Variables: { userId: string } }

/** Expo dev server and the web build. The native app sends no Origin. */
const DEV_ORIGINS = ['http://localhost:8081', 'http://localhost:4173']

function peerAddress(c: Context) {
  try {
    return getConnInfo(c).remote.address ?? '127.0.0.1'
  } catch {
    return '127.0.0.1' // app.request() in tests has no socket
  }
}

const ai = z.object({ key: z.string().min(10).max(500), provider: z.enum(['openai', 'anthropic', 'google', 'mistral', 'custom']).optional(), model: z.string().max(100).optional(), baseUrl: z.url().startsWith('https://').optional() })
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

const schemas = {
  name: z.object({ name: z.string().trim().max(60) }),
  join: z.object({ code: z.string().trim().min(4).max(12) }),
  sync: z.object({
    cursor: z.number().int().min(0),
    changes: z
      .array(z.object({ kind: z.enum(KINDS), id: z.string().min(1).max(80), updatedAt: z.iso.datetime(), deleted: z.boolean().optional(), data: z.unknown() }))
      .max(1000),
  }),
  importUrl: z.object({ url: z.url().startsWith('https://') }),
  buddy: z.object({ ai, today: day, lang: z.enum(['de', 'en']).optional(), messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(8000) })).min(1).max(40) }),
  estimate: z.object({ ai, lang: z.enum(['de', 'en']).optional(), text: z.string().max(2000).optional(), image: z.string().max(4_000_000).optional() }),
  label: z.object({ ai, image: z.string().min(1).max(4_000_000) }),
  transcribe: z.object({ ai, lang: z.enum(['de', 'en']).optional(), audio: z.string().max(8_000_000), mime: z.string().max(40).optional() }),
  list: z.object({
    items: z
      .array(
        z.object({
          id: z.string().min(1).max(80).optional(),
          name: z.string().trim().min(1).max(80).optional(),
          note: z.string().max(200).optional(),
          done: z.boolean().optional(),
          deleted: z.boolean().optional(),
        }),
      )
      .max(500),
  }),
}

const json = <T extends z.ZodType>(schema: T) =>
  zValidator('json', schema, (result, c) => {
    if (!result.success) return c.json({ error: 'Invalid request', issues: result.error.issues.slice(0, 5) }, 400)
  })

export function createApp(db: Db, options: AppOptions) {
  const verify = createVerifier(options.auth)
  const verifyAgent = createVerifier({ ...options.auth, audience: options.auth.mcpAudience })
  const publicUrl = (options.publicUrl ?? new URL(options.auth.mcpAudience).origin).replace(/\/+$/, '')
  const mcpConfig = { publicUrl, resource: options.auth.mcpAudience, issuer: options.auth.issuer, scopes: options.mcpScopes ?? ['bunny-basket'], net: options.net }
  const mcp = createMcp(db, mcpConfig)
  const mcpOrigins = [publicUrl, ...DEV_ORIGINS, ...(options.origins ?? [])].map((o) => new URL(o).hostname)
  const apiCalls = new Limiter(240, 60_000)
  const aiCalls = new Limiter(30, 60_000)
  const anonymous = new Limiter(60, 60_000)

  const app = new Hono<Env>()
  if (options.log !== false) app.use(logger())
  app.use(secureHeaders())
  app.use('/api/*', cors({ origin: [...DEV_ORIGINS, ...(options.origins ?? [])], allowHeaders: ['Content-Type', 'Authorization'], allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'], maxAge: 600 }))
  app.use('/api/*', bodyLimit({ maxSize: 12 * 1024 * 1024, onError: (c) => c.json({ error: 'Request too large' }, 413) }))

  app.get('/api/health', (c) => c.json({ ok: true, db: db.isOpen }))

  /**
   * Bearer token to user id. /api: Logto access tokens of the app. /api/v1: list tokens (bb_…).
   * /mcp: Logto access tokens for the MCP resource or MCP tokens (bbm_…). No token opens a route of another kind.
   */
  const authenticate = (lookup: (token: string) => Promise<string | null> | string | null, unauthorized?: (c: Context, tokenGiven: boolean) => Response) => async (c: Context<Env>, next: Next) => {
    const token = c.req.header('authorization')?.match(/^Bearer (.+)$/)?.[1]
    const userId = token ? await lookup(token) : null
    if (!userId) {
      const ip = clientIp(peerAddress(c), c.req.raw.headers, options.trustProxy ?? false)
      const wait = anonymous.retryAfter(ip)
      anonymous.hit(ip)
      if (wait) return tooMany(c, wait)
      if (unauthorized) return unauthorized(c, !!token)
      throw new HTTPException(401, { message: 'Unauthorized' })
    }
    const wait = apiCalls.retryAfter(userId)
    if (wait) return tooMany(c, wait)
    apiCalls.hit(userId)
    c.set('userId', userId)
    await next()
  }

  const requireUser = authenticate((token) => (tokenKind(token) ? null : verify(token)))
  const requireApiToken = authenticate((token) => userForToken(db, token, 'list'))
  const requireAgent = authenticate(
    (token) => (tokenKind(token) ? userForToken(db, token, 'mcp') : verifyAgent(token)),
    (c, tokenGiven) => c.json({ error: tokenGiven ? 'invalid_token' : 'Unauthorized' }, 401, { 'WWW-Authenticate': challenge(mcpConfig, tokenGiven) }),
  )

  const limitAi = async (c: Context<Env>, next: Next) => {
    const wait = aiCalls.retryAfter(c.get('userId'))
    if (wait) return tooMany(c, wait)
    aiCalls.hit(c.get('userId'))
    await next()
  }

  const api = new Hono<Env>()
  api.use(requireUser)

  const me = (userId: string) => {
    const householdId = ensureUser(db, userId)
    return { userId, household: { id: householdId, members: members(db, householdId) } }
  }

  api.get('/me', (c) => c.json(me(c.get('userId'))))
  api.post('/me', json(schemas.name), (c) => {
    ensureUser(db, c.get('userId'))
    setName(db, c.get('userId'), c.req.valid('json').name)
    return c.json(me(c.get('userId')))
  })
  api.delete('/me', (c) => {
    deleteUser(db, c.get('userId'))
    return c.json({ ok: true })
  })

  // Personal tokens: /token for the list API (scripts), /mcp-token for AI agents
  const tokenRoutes = (path: string, kind: TokenKind) => {
    api.get(path, (c) => c.json({ token: tokenInfo(db, c.get('userId'), kind) }))
    api.post(path, (c) => c.json(createToken(db, c.get('userId'), kind)))
    api.delete(path, (c) => {
      deleteToken(db, c.get('userId'), kind)
      return c.json({ ok: true })
    })
  }
  tokenRoutes('/token', 'list')
  tokenRoutes('/mcp-token', 'mcp')

  api.post('/household/invite', (c) => c.json(createInvite(db, ensureUser(db, c.get('userId')))))
  api.post('/household/join', json(schemas.join), (c) => {
    const householdId = joinHousehold(db, c.get('userId'), c.req.valid('json').code)
    if (!householdId) return c.json({ error: 'Code unbekannt oder abgelaufen', code: 'INVALID_CODE' }, 404)
    return c.json(me(c.get('userId')))
  })

  api.post('/sync', json(schemas.sync), (c) => {
    const { cursor, changes } = c.req.valid('json')
    return c.json(sync(db, c.get('userId'), cursor, changes))
  })

  api.get('/products/barcode/:code{[0-9]{6,14}}', async (c) => {
    const food = await productByBarcode(c.req.param('code'))
    return food ? c.json(food) : c.json({ error: 'Produkt nicht gefunden' }, 404)
  })
  api.get('/products/search', async (c) => {
    const q = c.req.query('q')?.trim() ?? ''
    return c.json(q.length < 2 ? [] : await searchProducts(q.slice(0, 80)))
  })

  api.get('/recipes/discover', async (c) => {
    const offset = Math.min(Math.max(Number(c.req.query('offset')) || 0, 0), 1000)
    return c.json(await discover((c.req.query('q') ?? '').trim().slice(0, 80), offset).catch(() => []))
  })
  api.get('/recipes/chefkoch/:id{[0-9]{1,20}}', async (c) => {
    const recipe = await chefkochRecipe(c.req.param('id')).catch(() => null)
    return recipe ? c.json(recipe) : c.json({ error: 'Rezept nicht gefunden' }, 404)
  })
  api.post('/recipes/import', json(schemas.importUrl), async (c) => {
    const recipe = await importRecipe(c.req.valid('json').url).catch(() => null)
    return recipe ? c.json(recipe) : c.json({ error: 'Auf dieser Seite wurde kein Rezept gefunden', code: 'NO_RECIPE' }, 422)
  })

  api.post('/ai/buddy', limitAi, json(schemas.buddy), async (c) => c.json(await buddy(db, c.get('userId'), c.req.valid('json'))))
  api.post('/ai/estimate', limitAi, json(schemas.estimate), async (c) => {
    const { ai, ...input } = c.req.valid('json')
    return c.json(await estimate(ai, input))
  })
  api.post('/ai/label', limitAi, json(schemas.label), async (c) => {
    const { ai, image } = c.req.valid('json')
    return c.json(await readLabel(ai, image))
  })
  api.post('/ai/transcribe', limitAi, json(schemas.transcribe), async (c) => {
    const { ai, audio, mime, lang } = c.req.valid('json')
    return c.json({ text: await transcribe(ai, audio, mime, lang) })
  })

  api.route('/support', supportRoutes(db, options.support))

  // For scripts and automations (e.g. a Bring or Google Keep sync), with the personal API token
  const v1 = new Hono<Env>()
  v1.use(requireApiToken)
  v1.get('/list', (c) => c.json({ items: readList(db, c.get('userId')) }))
  v1.post('/list', json(schemas.list), (c) => c.json({ items: writeList(db, c.get('userId'), c.req.valid('json').items) }))

  // v1 first: its routes answer before the app's Logto check on /api/*
  app.route('/api/v1', v1)
  app.route('/api', api)

  // MCP for AI agents. Discovery documents are public, everything else needs a token for the MCP resource.
  const metadata = (c: Context) => c.json(protectedResourceMetadata(mcpConfig), 200, { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=3600' })
  app.get(metadataPath(mcpConfig.resource), metadata)
  app.get('/.well-known/oauth-protected-resource', metadata)
  app.use('/mcp', async (c, next) => {
    if (!originAllowed(c.req.header('origin'), mcpOrigins)) return c.json({ error: 'Origin not allowed' }, 403)
    await next()
  })
  app.use('/mcp', bodyLimit({ maxSize: 8 * 1024 * 1024, onError: (c) => c.json({ error: 'Request too large' }, 413) }))
  app.all('/mcp', requireAgent, (c) => mcp(c.req.raw, c.get('userId')))

  // Recipe pictures stored through MCP: public, but only findable with the 32 random characters of their name
  app.get('/images/:name', (c) => {
    const image = readImage(db, c.req.param('name'))
    if (!image) return c.json({ error: 'Not found' }, 404)
    return c.body(Buffer.from(image.bytes), 200, { 'Content-Type': image.contentType, 'Cache-Control': 'public, max-age=31536000, immutable', 'Content-Security-Policy': "default-src 'none'" })
  })

  app.notFound((c) => c.json({ error: 'Not found' }, 404))
  app.onError((error, c) => {
    if (error instanceof HTTPException) return c.json({ error: error.message }, error.status)
    if (error instanceof AiError) return c.json({ error: error.message, code: 'AI_ERROR' }, error.status === 401 ? 400 : 502)
    console.error(error)
    return c.json({ error: 'Internal server error' }, 500)
  })

  return app
}
