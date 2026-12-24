import { supportConfigFromEnv } from '@mxgi/app-kit/server'
import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { authConfigFromEnv } from './auth.ts'
import { openDb } from './db.ts'

const env = process.env
const port = Number(env.PORT ?? 8787)

const app = createApp(openDb(), {
  auth: authConfigFromEnv(env),
  origins: env.TRUSTED_ORIGINS?.split(',').map((o) => o.trim()).filter(Boolean),
  trustProxy: env.TRUST_PROXY === 'true',
  support: supportConfigFromEnv(env),
})

serve({ fetch: app.fetch, port }, () => console.log(`Bunny Basket API on :${port}`))
