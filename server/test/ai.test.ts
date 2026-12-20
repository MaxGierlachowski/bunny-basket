import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { post, testApp, token } from './helpers.ts'

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
})

/** Fakes the AI: first answer calls tools, the second one replies. */
function fakeAi(answers: object[]) {
  const bodies: any[] = []
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    bodies.push(JSON.parse(String(init.body)))
    return Response.json({ choices: [{ message: answers.shift() }] })
  }) as typeof fetch
  return bodies
}

const call = (name: string, args: object) => ({ id: name, type: 'function', function: { name, arguments: JSON.stringify(args) } })

test('Buddy reads the recipe book and returns suggestions as widgets', async () => {
  const { app } = testApp()
  const anna = await token('anna')
  await post(app, '/api/sync', { cursor: 0, changes: [{ kind: 'recipe', id: 'curry', updatedAt: new Date().toISOString(), data: { id: 'curry', name: 'Linsencurry', servings: 4, category: 'alltag', ingredients: [{ foodId: 'rote-linsen', grams: 400 }], steps: [] } }] }, anna)
  const bodies = fakeAi([
    { role: 'assistant', content: null, tool_calls: [call('find_recipes', { query: 'curry' }), call('propose_plan', { recipeId: 'curry', day: '2026-12-19', slot: 'abend', portions: 2, addToList: true })] },
    { role: 'assistant', content: 'Wie wäre es mit Curry?' },
  ])
  const res = await post(app, '/api/ai/buddy', { ai: { key: 'sk-test-123456' }, today: '2026-12-18', messages: [{ role: 'user', content: 'Was koche ich morgen?' }] }, anna)
  const data = (await res.json()) as any
  assert.equal(data.reply, 'Wie wäre es mit Curry?')
  assert.deepEqual(data.widgets, [{ type: 'plan', recipeId: 'curry', day: '2026-12-19', slot: 'abend', portions: 2, addToList: true }])
  const found = JSON.parse(bodies[1].messages.find((m: any) => m.tool_call_id === 'find_recipes').content)
  assert.deepEqual(found, [{ id: 'curry', name: 'Linsencurry', category: 'alltag', kcalPerPortion: 340 }])
})

test('estimates come back as clean numbers', async () => {
  const { app } = testApp()
  fakeAi([{ role: 'assistant', content: '{"name":"Käsekrainer","grams":180,"kcal":"520.4","protein":20,"carbs":3,"fat":-1}' }])
  const res = await post(app, '/api/ai/estimate', { ai: { key: 'sk-test-123456' }, text: 'eine Käsekrainer' }, await token('anna'))
  assert.deepEqual(await res.json(), { name: 'Käsekrainer', grams: 180, kcal: 520, protein: 20, carbs: 3, fat: 0 })
})

test('a nutrition label photo gives values per 100 g', async () => {
  const { app } = testApp()
  const bodies = fakeAi([{ role: 'assistant', content: 'Hier: {"name":"Skyr Natur","brand":null,"unit":"g","kcal":63,"protein":"11,0","carbs":4,"fat":0.2}' }])
  const res = await post(app, '/api/ai/label', { ai: { key: 'sk-test-123456' }, image: 'aGVsbG8=' }, await token('anna'))
  assert.deepEqual(await res.json(), { name: 'Skyr Natur', unit: 'g', kcal: 63, protein: 11, carbs: 4, fat: 0.2 })
  assert.match(bodies[0].messages[1].content[1].image_url.url, /^data:image\/jpeg;base64,aGVsbG8=/)
})

test('label answers with units, nested objects or kJ still give the numbers', async () => {
  const { app } = testApp()
  fakeAi([{ role: 'assistant', content: '{"per_100g":{"energy":"1046 kJ / 250 kcal","protein":"11,0 g","Kohlenhydrate":"4 g","fat":"0,2 g"},"unit":"g"}' }])
  const res = await post(app, '/api/ai/label', { ai: { key: 'sk-test-123456' }, image: 'aGVsbG8=' }, await token('anna'))
  assert.deepEqual(await res.json(), { unit: 'g', kcal: 250, protein: 11, carbs: 4, fat: 0.2 })
})

test('a photo without a nutrition table says so instead of returning zeros', async () => {
  const { app } = testApp()
  fakeAi([{ role: 'assistant', content: '{"error":"keine Tabelle"}' }])
  const res = await post(app, '/api/ai/label', { ai: { key: 'sk-test-123456' }, image: 'aGVsbG8=' }, await token('anna'))
  assert.equal(res.status, 502)
  assert.match(((await res.json()) as any).error, /keine Nährwerttabelle/)
})
