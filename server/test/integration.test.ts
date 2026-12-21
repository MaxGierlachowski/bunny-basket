import assert from 'node:assert/strict'
import { test } from 'node:test'
import { get, post, testApp, token, type App } from './helpers.ts'

const del = (app: App, path: string, bearer: string) => app.request(path, { method: 'DELETE', headers: { authorization: `Bearer ${bearer}` } })

async function setup() {
  const { app } = testApp()
  const logto = await token('anna')
  const { token: apiToken } = (await (await post(app, '/api/token', {}, logto)).json()) as { token: string }
  return { app, logto, apiToken }
}

test('a personal token is shown once, then only its hint', async () => {
  const { app, logto, apiToken } = await setup()
  assert.match(apiToken, /^bb_[\w-]{43}$/)
  const { token: info } = (await (await get(app, '/api/token', logto)).json()) as any
  assert.equal(info.hint, `${apiToken.slice(0, 7)}…${apiToken.slice(-4)}`)
  assert.equal(info.lastUsedAt, null)
  assert.equal(JSON.stringify(info).includes(apiToken), false)
})

test('the token opens /api/v1 and nothing else, the app token not /api/v1', async () => {
  const { app, logto, apiToken } = await setup()
  assert.equal((await get(app, '/api/v1/list', apiToken)).status, 200)
  assert.equal((await get(app, '/api/me', apiToken)).status, 401)
  assert.equal((await get(app, '/api/v1/list', logto)).status, 401)
  assert.equal((await get(app, '/api/v1/list', 'bb_wrong')).status, 401)
  assert.equal((await get(app, '/api/v1/list')).status, 401)
})

test('a new token replaces the old one, deleting switches the API off', async () => {
  const { app, logto, apiToken } = await setup()
  const { token: second } = (await (await post(app, '/api/token', {}, logto)).json()) as { token: string }
  assert.equal((await get(app, '/api/v1/list', apiToken)).status, 401)
  assert.equal((await get(app, '/api/v1/list', second)).status, 200)
  await del(app, '/api/token', logto)
  assert.equal((await get(app, '/api/v1/list', second)).status, 401)
  assert.deepEqual(await (await get(app, '/api/token', logto)).json(), { token: null })
})

test('the list is read and written by name', async () => {
  const { app, logto, apiToken } = await setup()
  const write = async (items: unknown[]) => ((await (await post(app, '/api/v1/list', { items }, apiToken)).json()) as any).items
  let items = await write([{ name: 'Milch', note: '2 Liter' }, { name: 'Zahnpasta' }])
  assert.deepEqual(items.map((i: any) => [i.name, i.note, i.done]), [['Milch', '2 Liter', false], ['Zahnpasta', null, false]])

  items = await write([{ name: 'milch', done: true }, { name: 'Zahnpasta', deleted: true }, { name: 'Gibt es nicht', deleted: true }])
  assert.deepEqual(items.map((i: any) => [i.name, i.done]), [['milch', true]])

  // The app sees the change on its next sync, with a department for the store route
  const synced = (await (await post(app, '/api/sync', { cursor: 0, changes: [] }, logto)).json()) as any
  const milk = synced.records.find((r: any) => r.kind === 'list' && !r.deleted).data
  assert.equal(milk.done, true)
  assert.ok(milk.doneAt)
  assert.notEqual(milk.department, undefined)

  const read = (await (await get(app, '/api/v1/list', apiToken)).json()) as any
  assert.deepEqual(read.items, items)
})

test('items the app added are found by name and by id', async () => {
  const { app, logto, apiToken } = await setup()
  const item = { id: 'bls-x', name: 'Äpfel', department: 'obst-gemuese', done: false }
  await post(app, '/api/sync', { cursor: 0, changes: [{ kind: 'list', id: 'bls-x', updatedAt: '2026-01-01T00:00:00.000Z', data: item }] }, logto)
  const byName = (await (await post(app, '/api/v1/list', { items: [{ name: 'aepfel', note: 'rot' }] }, apiToken)).json()) as any
  assert.deepEqual(byName.items.map((i: any) => [i.id, i.note]), [['bls-x', 'rot']])
  const byId = (await (await post(app, '/api/v1/list', { items: [{ id: 'bls-x', done: true }] }, apiToken)).json()) as any
  assert.equal(byId.items[0].done, true)
})
