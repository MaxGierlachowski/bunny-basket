import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from 'jose'
import { createApp, type AppOptions } from '../src/app.ts'
import { openDb } from '../src/db.ts'

export type App = ReturnType<typeof createApp>

const issuer = 'https://auth.test/oidc'
const audience = 'https://api.test/api'
export const mcpAudience = 'https://api.test/mcp'
const { publicKey, privateKey } = await generateKeyPair('ES384')
const keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), alg: 'ES384', kid: 'test' }] })

/** db: pass one to start a second app on the same data (a restart, another secret). */
export function testApp(options: Partial<AppOptions> = {}, db = openDb(':memory:')) {
  const app = createApp(db, { auth: { issuer, audience, mcpAudience, keys }, publicUrl: 'https://api.test', log: false, ...options })
  return { app, db }
}

/** An access token as Logto would issue it for our API resource. */
export function token(sub: string, overrides: { audience?: string; issuer?: string; expiresIn?: string } = {}) {
  return new SignJWT({})
    .setProtectedHeader({ alg: 'ES384', kid: 'test' })
    .setSubject(sub)
    .setIssuer(overrides.issuer ?? issuer)
    .setAudience(overrides.audience ?? audience)
    .setIssuedAt()
    .setExpirationTime(overrides.expiresIn ?? '1h')
    .sign(privateKey)
}

export function post(app: App, path: string, body: unknown, bearer?: string) {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (bearer) headers.authorization = `Bearer ${bearer}`
  return app.request(path, { method: 'POST', headers, body: JSON.stringify(body) })
}

export function get(app: App, path: string, bearer?: string) {
  return app.request(path, { headers: bearer ? { authorization: `Bearer ${bearer}` } : {} })
}
