import { createApp, type AppOptions } from '../src/app.ts'
import { openDb } from '../src/db.ts'

export type App = Awaited<ReturnType<typeof createApp>>

export async function testApp(options: AppOptions = {}) {
  const db = openDb(':memory:')
  const app = await createApp(db, { secret: 'test-secret-that-is-long-enough-1234567890', log: false, ...options })
  return { app, db }
}

export function post(app: App, path: string, body: unknown, token?: string) {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (token) headers.authorization = `Bearer ${token}`
  return app.request(path, { method: 'POST', headers, body: JSON.stringify(body) })
}

export function get(app: App, path: string, token?: string) {
  return app.request(path, { headers: token ? { authorization: `Bearer ${token}` } : {} })
}

let n = 0
/** Signs up a fresh user and returns the bearer token from the set-auth-token header. */
export async function signUp(app: App, email = `bunny${++n}@example.com`) {
  const res = await post(app, '/api/auth/sign-up/email', { email, password: 'carrots123', name: 'Bunny' })
  if (res.status !== 200) throw new Error(`sign up failed: ${res.status} ${await res.text()}`)
  const token = res.headers.get('set-auth-token')
  if (!token) throw new Error('no set-auth-token header')
  return { token, email }
}
