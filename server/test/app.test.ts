import assert from 'node:assert/strict'
import { test } from 'node:test'
import { get, signUp, testApp } from './helpers.ts'

test('health answers ok', async () => {
  const { app } = await testApp()
  const res = await app.request('/api/health')
  assert.deepEqual(await res.json(), { ok: true, db: true })
})

test('unknown routes answer JSON 404', async () => {
  const { app } = await testApp()
  assert.equal((await app.request('/api/nope')).status, 404)
})

test('me needs a session and returns the account', async () => {
  const { app } = await testApp()
  assert.equal((await get(app, '/api/me')).status, 401)
  const { token, email } = await signUp(app)
  const me = (await (await get(app, '/api/me', token)).json()) as { email: string }
  assert.equal(me.email, email)
})

test('CORS allows the app origins only', async () => {
  const { app } = await testApp()
  const preflight = (origin: string) =>
    app.request('/api/me', { method: 'OPTIONS', headers: { origin, 'access-control-request-method': 'GET' } })
  assert.equal((await preflight('http://localhost:8081')).headers.get('access-control-allow-origin'), 'http://localhost:8081')
  assert.equal((await preflight('https://evil.example')).headers.get('access-control-allow-origin'), null)
})
