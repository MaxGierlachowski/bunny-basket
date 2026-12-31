import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { openDb } from '../src/db.ts'
import { stripJpegMetadata } from '../src/images.ts'
import { createToken, userForToken } from '../src/integration.ts'
import { get, mcpAudience, post, testApp, token, type App } from './helpers.ts'

const initialize = { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } }

function mcp(app: App, bearer?: string, headers: Record<string, string> = {}) {
  return app.request('https://api.test/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(bearer && { authorization: `Bearer ${bearer}` }), ...headers },
    body: JSON.stringify(initialize),
  })
}

async function tokens() {
  const { app, db } = testApp()
  const appToken = await token('anna')
  const agentToken = await token('anna', { audience: mcpAudience })
  const listToken = ((await (await post(app, '/api/token', {}, appToken)).json()) as any).token as string
  const mcpToken = ((await (await post(app, '/api/mcp-token', {}, appToken)).json()) as any).token as string
  return { app, db, appToken, agentToken, listToken, mcpToken }
}

test('every kind of token opens its own kind of route and nothing else', async () => {
  const { app, appToken, agentToken, listToken, mcpToken } = await tokens()
  const routes = {
    app: (t?: string) => get(app, '/api/me', t),
    list: (t?: string) => get(app, '/api/v1/list', t),
    mcp: (t?: string) => mcp(app, t),
  }
  const opens = { app: [appToken], list: [listToken], mcp: [agentToken, mcpToken] }
  for (const [route, call] of Object.entries(routes) as [keyof typeof routes, (t?: string) => Promise<Response>][]) {
    for (const t of [appToken, agentToken, listToken, mcpToken, undefined, 'bbm_wrong', 'bb_wrong', 'nonsense']) {
      const expected = opens[route].includes(t as string) ? 200 : 401
      assert.equal((await call(t)).status, expected, `${route} with ${t?.slice(0, 12) ?? 'no token'}`)
    }
  }
})

test('401 on /mcp points to the protected resource metadata', async () => {
  const { app } = testApp()
  const missing = await mcp(app)
  assert.equal(missing.status, 401)
  assert.equal(missing.headers.get('www-authenticate'), 'Bearer resource_metadata="https://api.test/.well-known/oauth-protected-resource/mcp", scope="bunny-basket"')
  const wrong = await mcp(app, await token('anna')) // the app's token: other audience
  assert.match(wrong.headers.get('www-authenticate')!, /^Bearer resource_metadata="[^"]+", scope="bunny-basket", error="invalid_token"/)
})

test('serves RFC 9728 metadata with Logto as authorization server', async () => {
  const { app } = testApp()
  for (const path of ['/.well-known/oauth-protected-resource/mcp', '/.well-known/oauth-protected-resource']) {
    const res = await app.request(path)
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('access-control-allow-origin'), '*')
    assert.deepEqual(await res.json(), {
      resource: 'https://api.test/mcp',
      authorization_servers: ['https://auth.test/oidc'],
      scopes_supported: ['bunny-basket'],
      bearer_methods_supported: ['header'],
      resource_name: 'Bunny Basket',
      resource_documentation: 'https://github.com/MaxGierlachowski/bunny-basket/blob/main/docs/mcp.md',
    })
  }
})

test('MCP access tokens must have the right audience, issuer and time', async () => {
  const { app } = testApp()
  assert.equal((await mcp(app, await token('anna', { audience: 'https://api.test/api' }))).status, 401)
  assert.equal((await mcp(app, await token('anna', { audience: 'https://other.example/mcp' }))).status, 401)
  assert.equal((await mcp(app, await token('anna', { audience: mcpAudience, issuer: 'https://evil/oidc' }))).status, 401)
  assert.equal((await mcp(app, await token('anna', { audience: mcpAudience, expiresIn: '-1m' }))).status, 401)
  assert.equal((await mcp(app, await token('anna', { audience: mcpAudience }))).status, 200)
})

test('a foreign Origin is refused, agents without one and our own origin pass', async () => {
  const { app } = testApp()
  const agent = await token('anna', { audience: mcpAudience })
  assert.equal((await mcp(app, agent, { origin: 'https://evil.example' })).status, 403)
  assert.equal((await mcp(app, agent, { origin: 'https://api.test' })).status, 200)
  assert.equal((await mcp(app, agent)).status, 200)
})

test('failed attempts on /mcp count against the same limit as the API', async () => {
  const { app } = testApp()
  let status = 0
  for (let i = 0; i < 61; i++) status = (await mcp(app, 'bbm_guess')).status
  assert.equal(status, 429)
})

test('the MCP token is shown once, renewed, turned off and goes with the account', async () => {
  const { app, db, appToken, mcpToken, listToken } = await tokens()
  assert.match(mcpToken, /^bbm_[\w-]{43}$/)
  const info = ((await (await get(app, '/api/mcp-token', appToken)).json()) as any).token
  assert.equal(info.hint, `${mcpToken.slice(0, 8)}…${mcpToken.slice(-4)}`)
  assert.equal(JSON.stringify(info).includes(mcpToken), false)
  // The list token is untouched by the MCP token and the other way round
  assert.equal(((await (await get(app, '/api/token', appToken)).json()) as any).token.hint, `${listToken.slice(0, 7)}…${listToken.slice(-4)}`)

  const renewed = ((await (await post(app, '/api/mcp-token', {}, appToken)).json()) as any).token
  assert.equal((await mcp(app, mcpToken)).status, 401)
  assert.equal((await mcp(app, renewed)).status, 200)
  await app.request('/api/mcp-token', { method: 'DELETE', headers: { authorization: `Bearer ${appToken}` } })
  assert.equal((await mcp(app, renewed)).status, 401)
  assert.equal((await get(app, '/api/v1/list', listToken)).status, 200)

  const again = ((await (await post(app, '/api/mcp-token', {}, appToken)).json()) as any).token
  await app.request('/api/me', { method: 'DELETE', headers: { authorization: `Bearer ${appToken}` } })
  assert.equal((await mcp(app, again)).status, 401)
  assert.equal((db.prepare('SELECT count(*) AS n FROM api_tokens').get() as any).n, 0)
})

test('the migration keeps list tokens of the old table working', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bunny-basket-'))
  try {
    const old = new DatabaseSync(join(dir, 'bunny-basket.db'))
    old.exec(`
      CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
      CREATE TABLE api_tokens (user_id TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE, hash TEXT NOT NULL UNIQUE, hint TEXT NOT NULL, created_at TEXT NOT NULL, last_used_at TEXT);
      INSERT INTO users VALUES ('anna', '', '2026-01-01');
    `)
    old.prepare("INSERT INTO api_tokens VALUES ('anna', ?, 'bb_o…_old', '2026-01-01', NULL)").run(createHash('sha256').update('bb_old').digest('hex'))
    old.close()

    const db = openDb(dir)
    assert.equal(userForToken(db, 'bb_old', 'list'), 'anna')
    assert.equal(userForToken(db, 'bb_old', 'mcp'), null)
    createToken(db, 'anna', 'mcp') // a second token next to it
    assert.equal(userForToken(db, 'bb_old', 'list'), 'anna')
    db.close()
    openDb(dir).close() // runs again without harm
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('Exif and comments are stripped from JPEGs', () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x08, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0xff, 0xdb, 0x00, 0x04, 0x01, 0x02, 0xff, 0xfe, 0x00, 0x03, 0x41, 0xff, 0xda, 0x00, 0x02, 0x09, 0xff, 0xd9])
  assert.deepEqual([...stripJpegMetadata(jpeg)], [0xff, 0xd8, 0xff, 0xdb, 0x00, 0x04, 0x01, 0x02, 0xff, 0xda, 0x00, 0x02, 0x09, 0xff, 0xd9])
})

