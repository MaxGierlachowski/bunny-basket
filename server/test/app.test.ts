import assert from 'node:assert/strict'
import { test } from 'node:test'
import { get, post, testApp, token } from './helpers.ts'

test('health answers ok', async () => {
  const { app } = testApp()
  assert.deepEqual(await (await app.request('/api/health')).json(), { ok: true, db: true })
})

test('api needs a valid Logto access token', async () => {
  const { app } = testApp()
  assert.equal((await get(app, '/api/me')).status, 401)
  assert.equal((await get(app, '/api/me', 'nonsense')).status, 401)
  assert.equal((await get(app, '/api/me', await token('anna', { audience: 'https://other/api' }))).status, 401)
  assert.equal((await get(app, '/api/me', await token('anna', { issuer: 'https://evil/oidc' }))).status, 401)
  assert.equal((await get(app, '/api/me', await token('anna', { expiresIn: '-1m' }))).status, 401)
  const me = (await (await get(app, '/api/me', await token('anna'))).json()) as any
  assert.equal(me.userId, 'anna')
  assert.equal(me.household.members.length, 1)
})

test('unknown routes answer JSON 404', async () => {
  const { app } = testApp()
  assert.equal((await get(app, '/api/nope', await token('anna'))).status, 404)
})

test('CORS allows the dev origins only', async () => {
  const { app } = testApp()
  const preflight = (origin: string) => app.request('/api/me', { method: 'OPTIONS', headers: { origin, 'access-control-request-method': 'GET' } })
  assert.equal((await preflight('http://localhost:8081')).headers.get('access-control-allow-origin'), 'http://localhost:8081')
  assert.equal((await preflight('https://evil.example')).headers.get('access-control-allow-origin'), null)
})

test('invalid bodies are refused', async () => {
  const { app } = testApp()
  const res = await post(app, '/api/sync', { cursor: -1, changes: [] }, await token('anna'))
  assert.equal(res.status, 400)
})
