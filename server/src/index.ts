import { supportConfigFromEnv } from '@mxgi/app-kit/server'
import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { SECRET_ENV, keySecretFromEnv } from './aiKeys.ts'
import { authConfigFromEnv, publicUrlFromEnv } from './auth.ts'
import { openDb } from './db.ts'

const env = process.env
const port = Number(env.PORT ?? 8787)
// A malformed secret stops the start here. A missing one only turns off storing AI keys.
const keySecret = keySecretFromEnv(env)
if (!keySecret) console.warn(`${SECRET_ENV} is not set: AI keys cannot be stored, everything else works.`)

const app = createApp(openDb(), {
  auth: authConfigFromEnv(env),
  publicUrl: publicUrlFromEnv(env),
  mcpScopes: env.MCP_SCOPES?.split(/[\s,]+/).filter(Boolean),
  origins: env.TRUSTED_ORIGINS?.split(',').map((o) => o.trim()).filter(Boolean),
  trustProxy: env.TRUST_PROXY === 'true',
  support: supportConfigFromEnv(env),
  keySecret,
})

serve({ fetch: app.fetch, port }, () => console.log(`Bunny Basket API on :${port}`))
