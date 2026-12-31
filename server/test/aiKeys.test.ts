import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { afterEach, test } from 'node:test'
import { SECRET_ENV, decrypt, encrypt, keySecretFromEnv } from '../src/aiKeys.ts'
import { openDb } from '../src/db.ts'
import type { Net } from '../src/net.ts'
import { get, post, testApp, token, type App } from './helpers.ts'

const KEY = 'sk-test-SECRETVALUE-0123456789abcd'
const secret = () => randomBytes(32)

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
})

type Seen = { url: string; authorization: string | null; redirect?: RequestRedirect }

/** A fake provider: records where requests went and with which key, answers with `answer`. */
function fakeProvider(answer: (url: string) => Response = () => Response.json({ choices: [{ message: { role: 'assistant', content: 'Hallo!' } }] })) {
  const seen: Seen[] = []
  const fetch = (async (url: string | URL, init: RequestInit) => {
    seen.push({ url: String(url), authorization: new Headers(init.headers).get('authorization'), redirect: init.redirect })
    return answer(String(url))
  }) as typeof globalThis.fetch
  globalThis.fetch = fetch
  return seen
}

/** DNS for tests: own addresses resolve to a public or a private address. */
const net: Net = { lookup: async (host) => [{ address: host.startsWith('intern') ? '10.0.0.5' : '93.184.216.34' }] }

const del = (app: App, path: string, bearer: string) => app.request(path, { method: 'DELETE', headers: { authorization: `Bearer ${bearer}` } })
const json = async (res: Response) => ({ status: res.status, body: (await res.json()) as any })
const ask = (app: App, bearer: string, extra: object = {}) => post(app, '/api/ai/buddy', { today: '2026-12-31', messages: [{ role: 'user', content: 'Hallo' }], ...extra }, bearer)

async function setup(options: { keySecret?: Buffer | null } = {}) {
  const { app, db } = testApp({ keySecret: 'keySecret' in options ? options.keySecret : secret(), net })
  const anna = await token('anna')
  return { app, db, anna }
}

test('the secret comes from AI_KEY_SECRET: missing turns keys off, malformed stops the start', () => {
  assert.equal(keySecretFromEnv({}), null)
  assert.equal(keySecretFromEnv({ [SECRET_ENV]: '  ' }), null)
  assert.equal(keySecretFromEnv({ [SECRET_ENV]: randomBytes(32).toString('base64') })!.length, 32)
  for (const wrong of ['geheim', randomBytes(16).toString('base64'), randomBytes(33).toString('base64'), randomBytes(32).toString('hex')])
    assert.throws(() => keySecretFromEnv({ [SECRET_ENV]: wrong }), /openssl rand -base64 32/)
})

test('without the secret the server works, saving a key says why it cannot', async () => {
  const { app, anna } = await setup({ keySecret: null })
  assert.equal((await post(app, '/api/sync', { cursor: 0, changes: [] }, anna)).status, 200)
  assert.deepEqual((await json(await get(app, '/api/ai/connections', anna))).body, { available: false, buddy: null, photos: null })
  const saved = await json(await post(app, '/api/ai/connections/buddy', { provider: 'openai', key: KEY }, anna))
  assert.equal(saved.status, 503)
  assert.equal(saved.body.code, 'AI_KEYS_UNAVAILABLE')
  const asked = await json(await ask(app, anna))
  assert.equal(asked.body.code, 'AI_KEY_MISSING')
})

test('a saved key is used for Buddy without being sent, and never comes back', async () => {
  const { app, db, anna } = await setup()
  const saved = await json(await post(app, '/api/ai/connections/buddy', { provider: 'mistral', model: 'mistral-small', key: KEY }, anna))
  assert.deepEqual(saved.body, { provider: 'mistral', model: 'mistral-small', hint: 'abcd', usable: true })
  assert.deepEqual((await json(await get(app, '/api/ai/connections', anna))).body, { available: true, buddy: saved.body, photos: null })

  const seen = fakeProvider()
  const asked = await json(await ask(app, anna))
  assert.equal(asked.body.reply, 'Hallo!')
  assert.deepEqual(seen, [{ url: 'https://api.mistral.ai/v1/chat/completions', authorization: `Bearer ${KEY}`, redirect: 'manual' }])

  const stored = db.prepare('SELECT * FROM ai_keys').all() as any[]
  assert.equal(stored.length, 1)
  assert.ok(!JSON.stringify(stored).includes('SECRETVALUE'))
  assert.ok(!Buffer.from(stored[0].ciphertext).toString('latin1').includes('SECRETVALUE'))
})

test('photos use their own stored connection, estimate picks it for pictures', async () => {
  const { app, anna } = await setup()
  await post(app, '/api/ai/connections/buddy', { provider: 'openai', key: KEY }, anna)
  await post(app, '/api/ai/connections/photos', { provider: 'google', key: 'AIza-photo-key-9999' }, anna)
  const seen = fakeProvider(() => Response.json({ choices: [{ message: { content: '{"name":"Apfel","grams":150,"kcal":80,"protein":0,"carbs":20,"fat":0}' } }] }))
  await post(app, '/api/ai/estimate', { image: 'aGVsbG8=' }, anna)
  await post(app, '/api/ai/estimate', { text: 'ein Apfel' }, anna)
  await post(app, '/api/ai/estimate', { image: 'aGVsbG8=', use: 'buddy' }, anna) // photo mode "same"
  assert.deepEqual(seen.map((s) => s.authorization), ['Bearer AIza-photo-key-9999', `Bearer ${KEY}`, `Bearer ${KEY}`])
})

test('changing provider or address needs the key again, the model alone does not', async () => {
  const { app, anna } = await setup()
  await post(app, '/api/ai/connections/buddy', { provider: 'custom', baseUrl: 'https://llm.example.org/v1', key: KEY }, anna)
  const model = await json(await post(app, '/api/ai/connections/buddy', { provider: 'custom', baseUrl: 'https://llm.example.org/v1/', model: 'qwen' }, anna))
  assert.equal(model.status, 200)
  assert.equal(model.body.model, 'qwen')
  for (const change of [{ provider: 'openai' }, { provider: 'custom', baseUrl: 'https://evil.example.com/v1' }]) {
    const res = await json(await post(app, '/api/ai/connections/buddy', change, anna))
    assert.equal(res.status, 409)
    assert.equal(res.body.code, 'AI_KEY_REQUIRED')
  }
  const seen = fakeProvider()
  await ask(app, anna)
  assert.equal(seen[0].url, 'https://llm.example.org/v1/chat/completions')
})

test('own addresses must be public, also later, and redirects are not followed', async () => {
  const { app, db, anna } = await setup()
  const blocked = await json(await post(app, '/api/ai/connections/buddy', { provider: 'custom', baseUrl: 'https://intern.example.org/v1', key: KEY }, anna))
  assert.equal(blocked.status, 400)
  assert.equal(blocked.body.code, 'AI_ADDRESS_BLOCKED')
  assert.equal((db.prepare('SELECT count(*) AS n FROM ai_keys').get() as any).n, 0)

  await post(app, '/api/ai/connections/buddy', { provider: 'custom', baseUrl: 'https://llm.example.org/v1', key: KEY }, anna)
  const seen = fakeProvider(() => new Response(null, { status: 307, headers: { location: 'https://intern.example.org/steal' } }))
  const redirected = await json(await ask(app, anna))
  assert.equal(redirected.status, 502)
  assert.equal(seen.length, 1)

  // DNS that later points inside our network is refused before anything is sent
  const rebound = testApp({ keySecret: null, net: { lookup: async () => [{ address: '127.0.0.1' }] } })
  const tries = fakeProvider()
  const res = await post(rebound.app, '/api/ai/buddy', { ai: { key: KEY, provider: 'custom', baseUrl: 'https://llm.example.org/v1' }, today: '2026-12-31', messages: [{ role: 'user', content: 'Hi' }] }, anna)
  assert.equal(res.status, 400)
  assert.equal(tries.length, 0)
})

test('keys are per person, not per household', async () => {
  const { app, db, anna } = await setup()
  const ben = await token('ben')
  await post(app, '/api/ai/connections/buddy', { provider: 'openai', key: KEY }, anna)
  const { code } = (await (await post(app, '/api/household/invite', {}, anna)).json()) as any
  await post(app, '/api/household/join', { code }, ben)

  assert.deepEqual((await json(await get(app, '/api/ai/connections', ben))).body.buddy, null)
  assert.equal((await json(await ask(app, ben))).body.code, 'AI_KEY_MISSING')
  const records = JSON.stringify(await (await post(app, '/api/sync', { cursor: 0, changes: [], kinds: ['food', 'recipe', 'setting'] }, ben)).json())
  assert.ok(!records.includes('SECRETVALUE'))

  // Copying Anna's row to Ben does not give him her key: the user is part of the encryption
  db.prepare("INSERT INTO ai_keys SELECT 'ben', purpose, provider, model, base_url, nonce, ciphertext, hint, updated_at FROM ai_keys WHERE user_id = 'anna'").run()
  assert.equal((await json(await get(app, '/api/ai/connections', ben))).body.buddy.usable, false)
  assert.equal((await json(await ask(app, ben))).body.code, 'AI_KEY_UNREADABLE')
})

test('tampering with the ciphertext, the address or the secret is detected', async () => {
  const keySecret = secret()
  const db = openDb(':memory:')
  const make = (s: Buffer) => testApp({ keySecret: s, net }, db).app
  const anna = await token('anna')
  await post(make(keySecret), '/api/ai/connections/buddy', { provider: 'custom', baseUrl: 'https://llm.example.org/v1', key: KEY }, anna)

  const usable = async (app: App) => (await json(await get(app, '/api/ai/connections', anna))).body.buddy.usable
  assert.equal(await usable(make(keySecret)), true)

  // The secret was lost or changed: keys must be entered again, nothing crashes
  const other = make(secret())
  assert.equal(await usable(other), false)
  const res = await json(await ask(other, anna))
  assert.equal(res.status, 409)
  assert.equal(res.body.code, 'AI_KEY_UNREADABLE')

  // Redirecting the stored key by editing the table fails: the address is part of the encryption
  db.prepare("UPDATE ai_keys SET base_url = 'https://evil.example.com/v1'").run()
  assert.equal(await usable(make(keySecret)), false)
  db.prepare("UPDATE ai_keys SET base_url = 'https://llm.example.org/v1'").run()
  assert.equal(await usable(make(keySecret)), true)

  const row = db.prepare('SELECT ciphertext FROM ai_keys').get() as { ciphertext: Uint8Array }
  const flipped = Buffer.from(row.ciphertext)
  flipped[0] ^= 1
  db.prepare('UPDATE ai_keys SET ciphertext = ?').run(flipped)
  assert.equal(await usable(make(keySecret)), false)

  // Entering the key again fixes it
  await post(make(keySecret), '/api/ai/connections/buddy', { provider: 'custom', baseUrl: 'https://llm.example.org/v1', key: KEY }, anna)
  assert.equal(await usable(make(keySecret)), true)
})

test('requests of old apps that send their key keep working and store nothing', async () => {
  const { app, db, anna } = await setup()
  const seen = fakeProvider()
  const res = await json(await ask(app, anna, { ai: { key: 'sk-old-app-key-1234', provider: 'openai' } }))
  assert.equal(res.body.reply, 'Hallo!')
  assert.equal(seen[0].authorization, 'Bearer sk-old-app-key-1234')
  assert.equal((db.prepare('SELECT count(*) AS n FROM ai_keys').get() as any).n, 0)
})

test('the key never appears in errors: provider messages and refused input', async () => {
  const { app, anna } = await setup()
  await post(app, '/api/ai/connections/buddy', { provider: 'openai', key: KEY }, anna)
  fakeProvider(() => Response.json({ error: { message: `Incorrect API key provided: ${KEY}. Also ${KEY.slice(0, 12)}…${KEY.slice(-6)}` } }, { status: 401 }))
  const text = await (await ask(app, anna)).text()
  assert.ok(!text.includes('SECRETVALUE') && !text.includes(KEY.slice(-6)), text)
  assert.match(text, /Incorrect API key provided/)

  const tooLong = await (await post(app, '/api/ai/connections/buddy', { provider: 'openai', key: `${KEY}${'x'.repeat(500)}` }, anna)).text()
  const tooShort = await (await post(app, '/api/ai/connections/buddy', { provider: 'nope', key: 'SECRETVAL' }, anna)).text()
  for (const body of [tooLong, tooShort]) assert.ok(!body.includes('SECRETVAL'), body)
})

test('removing the key, signing out and deleting the account', async () => {
  const { app, db, anna } = await setup()
  await post(app, '/api/ai/connections/buddy', { provider: 'openai', key: KEY }, anna)
  await post(app, '/api/ai/connections/photos', { provider: 'openai', key: KEY }, anna)
  assert.equal((await del(app, '/api/ai/connections/photos', anna)).status, 200)
  assert.equal((await json(await get(app, '/api/ai/connections', anna))).body.photos, null)

  // Signing out is local to the phone: a new sign in (new token) still has the key
  assert.equal((await json(await get(app, '/api/ai/connections', await token('anna')))).body.buddy.hint, 'abcd')

  await del(app, '/api/me', anna)
  assert.equal((db.prepare('SELECT count(*) AS n FROM ai_keys').get() as any).n, 0)
})

test('a truncated or missing authentication tag is never accepted', () => {
  const s = secret()
  const aad = Buffer.from('context')
  for (const key of ['', KEY]) {
    const { nonce, ciphertext } = encrypt(s, aad, key)
    assert.equal(decrypt(s, aad, nonce, ciphertext), key)
    for (const cut of [1, 4, 8, 15, 16]) assert.equal(decrypt(s, aad, nonce, ciphertext.subarray(0, ciphertext.length - cut)), null, `cut ${cut}`)
  }
})
