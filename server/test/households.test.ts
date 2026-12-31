import assert from 'node:assert/strict'
import { test } from 'node:test'
import { get, post, testApp, token } from './helpers.ts'

const at = (minute: number) => new Date(Date.UTC(2026, 11, 18, 12, minute)).toISOString()

test('two people share recipes through an invite, diaries stay private', async () => {
  const { app } = testApp()
  const [anna, ben] = [await token('anna'), await token('ben')]
  await post(app, '/api/me', { name: 'Anna' }, anna)
  await post(app, '/api/me', { name: 'Ben' }, ben)

  await post(app, '/api/sync', { cursor: 0, changes: [
    { kind: 'recipe', id: 'r1', updatedAt: at(1), data: { name: 'Curry' } },
    { kind: 'log', id: 'l1', updatedAt: at(1), data: { name: 'Apfel' } },
  ] }, anna)

  const { code } = (await (await post(app, '/api/household/invite', {}, anna)).json()) as any
  assert.match(code, /^[A-Z2-9]{6}$/)
  assert.equal((await post(app, '/api/household/join', { code: 'XXXXXX' }, ben)).status, 404)
  const joined = (await (await post(app, '/api/household/join', { code: code.toLowerCase() }, ben)).json()) as any
  assert.deepEqual(joined.household.members.map((m: any) => m.name), ['Anna', 'Ben'])

  const pulled = (await (await post(app, '/api/sync', { cursor: 0, changes: [] }, ben)).json()) as any
  assert.deepEqual(pulled.records.map((r: any) => r.id), ['r1'])
})

test('the newer change wins and the cursor only returns what is new', async () => {
  const { app } = testApp()
  const anna = await token('anna')
  const sync = async (cursor: number, changes: object[]) => (await (await post(app, '/api/sync', { cursor, changes }, anna)).json()) as any

  const first = await sync(0, [{ kind: 'list', id: 'i1', updatedAt: at(5), data: { name: 'Milch', done: false } }])
  const stale = await sync(first.cursor, [{ kind: 'list', id: 'i1', updatedAt: at(4), data: { name: 'Milch', done: true } }])
  assert.equal(stale.records.length, 0)
  const newer = await sync(first.cursor, [{ kind: 'list', id: 'i1', updatedAt: at(6), deleted: true, data: null }])
  assert.equal(newer.records[0].deleted, true)
  assert.equal((await sync(newer.cursor, [])).records.length, 0)
})

test('deleting the account removes the household when nobody is left', async () => {
  const { app, db } = testApp()
  const anna = await token('anna')
  await post(app, '/api/sync', { cursor: 0, changes: [{ kind: 'recipe', id: 'r1', updatedAt: at(1), data: {} }] }, anna)
  await app.request('/api/me', { method: 'DELETE', headers: { authorization: `Bearer ${anna}` } })
  assert.equal((db.prepare('SELECT count(*) AS n FROM records').get() as any).n, 0)
  assert.equal((db.prepare('SELECT count(*) AS n FROM households').get() as any).n, 0)
  assert.equal((await get(app, '/api/me', anna)).status, 200)
})

const NEW_APP = ['food', 'recipe', 'meal', 'plan', 'list', 'household', 'log', 'profile', 'setting']

test('preferences sync to the person\'s other phone, not to the household and not to old apps', async () => {
  const { app } = testApp()
  const [anna, ben] = [await token('anna'), await token('ben')]
  const { code } = (await (await post(app, '/api/household/invite', {}, anna)).json()) as any
  await post(app, '/api/household/join', { code }, ben)
  await post(app, '/api/sync', { cursor: 0, kinds: NEW_APP, changes: [
    { kind: 'setting', id: 'appearance', updatedAt: at(1), data: { id: 'appearance', value: 'dark' } },
    { kind: 'recipe', id: 'r1', updatedAt: at(1), data: { id: 'r1', name: 'Curry' } },
  ] }, anna)

  const pull = async (bearer: string, kinds?: string[]) => ((await (await post(app, '/api/sync', { cursor: 0, changes: [], kinds }, bearer)).json()) as any).records.map((r: any) => `${r.kind}:${r.id}`)
  assert.deepEqual(await pull(anna, NEW_APP), ['setting:appearance', 'recipe:r1']) // a second phone of Anna
  assert.deepEqual(await pull(anna), ['recipe:r1']) // build 8 and older never get the new kind
  assert.deepEqual(await pull(ben, NEW_APP), ['recipe:r1'])
  assert.equal((await post(app, '/api/sync', { cursor: 0, changes: [], kinds: ['nope'] }, anna)).status, 400)
})

test('a fresh install that sends nothing keeps the account\'s preferences, an older change never wins', async () => {
  const { app } = testApp()
  const anna = await token('anna')
  const sync = async (changes: object[]) => (await (await post(app, '/api/sync', { cursor: 0, kinds: NEW_APP, changes }, anna)).json()) as any
  await sync([{ kind: 'setting', id: 'nudges', updatedAt: at(5), data: { id: 'nudges', value: false } }])
  const fresh = await sync([])
  assert.deepEqual(fresh.records.map((r: any) => r.data), [{ id: 'nudges', value: false }])
  const stale = await sync([{ kind: 'setting', id: 'nudges', updatedAt: at(4), data: { id: 'nudges', value: true } }])
  assert.deepEqual(stale.records.map((r: any) => r.data.value), [false])
})
