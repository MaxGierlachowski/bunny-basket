import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { HOUSEHOLD_IMAGE_BYTES } from '../src/images.ts'
import type { Net } from '../src/net.ts'
import { TOOLS } from '../src/tools/index.ts'
import { randomBytes } from 'node:crypto'
import type { AppOptions } from '../src/app.ts'
import { get, mcpAudience, post, testApp, token, type App } from './helpers.ts'

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

/** A real MCP client (the official SDK) talking to the app in-process. */
async function connect(app: App, bearer: string) {
  const client = new Client({ name: 'test', version: '1.0.0' })
  const transport = new StreamableHTTPClientTransport(new URL('https://api.test/mcp'), {
    requestInit: { headers: { authorization: `Bearer ${bearer}` } },
    fetch: async (url, init) => app.request(String(url), init as RequestInit),
  })
  await client.connect(transport)
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const result = (await client.callTool({ name, arguments: args })) as { isError?: boolean; content: { text: string }[] }
    const text = result.content[0]?.text ?? ''
    if (result.isError) throw new Error(text)
    return JSON.parse(text)
  }
  return { client, call }
}

/** Anna with a Logto token for the MCP resource, as an agent gets it through OAuth. */
async function agent(options: Partial<AppOptions> = {}, user = 'anna') {
  const { app, db } = testApp(options)
  const appToken = await token(user)
  await get(app, '/api/me', appToken)
  return { app, db, appToken, ...(await connect(app, await token(user, { audience: mcpAudience }))) }
}

const sync = async (app: App, bearer: string) => ((await (await post(app, '/api/sync', { cursor: 0, changes: [] }, bearer)).json()) as any).records as any[]

test('lists every tool of the registry with annotations', async () => {
  const { client } = await agent()
  const { tools } = await client.listTools()
  assert.deepEqual(tools.map((t) => t.name).sort(), TOOLS.map((t) => t.name).sort())
  const byName = new Map(tools.map((t) => [t.name, t]))
  assert.equal(byName.get('get_recipe')!.annotations?.readOnlyHint, true)
  assert.equal(byName.get('delete_recipe')!.annotations?.destructiveHint, true)
  assert.equal(byName.get('import_recipe_from_link')!.annotations?.openWorldHint, true)
  assert.equal(byName.get('create_recipe')!.inputSchema.type, 'object')
})

test('recipes: create, read, search, change in part, favourite, cook, delete', async () => {
  const { call } = await agent()
  const created = await call('create_recipe', { name: 'Topfenpalatschinken', servings: 4, ingredients: ['250 g Topfen', '2 Eier', '1 Prise Zauberpulver'], steps: ['Rühren.', 'Backen.'], minutes: 30 })
  assert.equal(created.ingredients.length, 3)
  assert.match(created.ingredients[0].foodId, /^bls:/)
  assert.equal(created.ingredients[2].foodId, 'own-zauberpulver') // unknown food becomes an own one, like in the app
  assert.ok(created.perPortion.kcal > 0)

  const found = await call('search_recipes', { query: 'palatschinken' })
  assert.deepEqual(found.map((r: any) => r.id), [created.id])

  const changed = await call('update_recipe', { id: created.id, servings: 2, minutes: null })
  assert.equal(changed.servings, 2)
  assert.equal(changed.minutes, undefined)
  assert.equal(changed.name, 'Topfenpalatschinken') // untouched fields stay
  assert.deepEqual(changed.steps, ['Rühren.', 'Backen.'])

  assert.equal((await call('set_recipe_favorite', { id: created.id, favorite: true })).favorite, true)
  assert.ok((await call('mark_recipe_cooked', { id: created.id })).cookedAt)
  assert.equal((await call('get_recipe', { id: created.id })).favorite, true)
  assert.deepEqual((await call('search_recipes', { favoritesOnly: true })).length, 1)

  await call('delete_recipe', { id: created.id })
  await assert.rejects(call('get_recipe', { id: created.id }), /Recipe ".*" not found. Use search_recipes/)
})

test('invalid input is refused with a message the agent can act on', async () => {
  const { call } = await agent()
  await assert.rejects(call('log_estimate', { name: 'x', kcal: -5, protein: 0, carbs: 0, fat: 0, slot: 'abend' }))
  await assert.rejects(call('get_diary_day', { day: '2026-02-30' }), /Not a real date/)
  await assert.rejects(call('plan_recipe', { recipeId: 'nope', day: '2026-12-31' }), /search_recipes/)
  await assert.rejects(call('log_estimate', { name: 'Mineralwasser', kcal: 0, protein: 0, carbs: 0, fat: 0, slot: 'mittag' }), /Bunny Sip/)
  await assert.rejects(call('update_profile', { macros: { protein: 50, carbs: 50, fat: 50 } }), /100/)
})

test('plan: one recipe per slot, change, remove, ingredients onto the list', async () => {
  const { call } = await agent()
  const a = await call('create_recipe', { name: 'Linsencurry', servings: 2, ingredients: ['200 g Linsen', '1 Zwiebel'] })
  const b = await call('create_recipe', { name: 'Ofengemüse', servings: 2, ingredients: ['500 g Kartoffeln'] })

  const first = await call('plan_recipe', { recipeId: a.id, day: '2026-12-31', slot: 'abend', portions: 4, addToList: false })
  assert.deepEqual(first.addedToList, [])
  const replaced = await call('plan_recipe', { recipeId: b.id, day: '2026-12-31', slot: 'abend', portions: 2, addToList: false })
  assert.equal(replaced.entry.id, first.entry.id) // same slot: replaced, like the app
  let plan = await call('get_week_plan', { from: '2026-12-28' })
  assert.deepEqual(plan.map((p: any) => [p.recipe, p.portions]), [['Ofengemüse', 2]])

  const lunch = await call('plan_recipe', { recipeId: a.id, day: '2026-12-31', slot: 'mittag', portions: 2 })
  assert.ok(lunch.addedToList.length >= 2) // default like the app: ingredients onto the list
  await assert.rejects(call('update_plan_entry', { id: lunch.entry.id, slot: 'abend' }), /already planned/)
  assert.equal((await call('update_plan_entry', { id: lunch.entry.id, portions: 3 })).recipeId, a.id)

  const lentils = a.ingredients[0].foodId
  const before = (await call('get_shopping_list')).items.find((i: any) => i.id === lentils).grams
  await call('add_plan_to_list', { entryIds: [lunch.entry.id] })
  const after = (await call('get_shopping_list')).items.find((i: any) => i.id === lentils).grams
  assert.equal(after, before + 300) // added to the open item: 200 g * 3 / 2

  await call('remove_plan_entry', { id: lunch.entry.id })
  plan = await call('get_week_plan', { from: '2026-12-31', days: 1 })
  assert.equal(plan.length, 1)
})

test('shopping list: add, merge, change in part, tick, finish learns the route', async () => {
  const { call, db } = await agent()
  let items = await call('add_to_list', { items: [{ name: 'Klopapier' }, { foodId: 'bls:M111200', grams: 500 }] })
  assert.equal(items.length, 2)
  items = await call('add_to_list', { items: [{ foodId: 'bls:M111200', grams: 250 }] })
  assert.equal(items[0].grams, 750)

  const changed = await call('update_list_item', { id: 'klopapier', note: '3 Packungen' })
  assert.equal(changed.note, '3 Packungen')
  assert.equal(changed.name, 'Klopapier')
  assert.equal((await call('update_list_item', { id: 'klopapier', note: null })).note, null)

  const names = ['Äpfel', 'Brot', 'Faschiertes', 'Joghurt', 'Reis', 'Klopapier']
  await call('add_to_list', { items: names.slice(0, 5).map((name) => ({ name })) })
  for (const item of (await call('get_shopping_list')).items.filter((i: any) => names.includes(i.name))) {
    await call('tick_list_item', { id: item.id })
  }
  const done = await call('finish_shopping')
  assert.equal(done.bought, 6)
  assert.ok(done.learnedRoute.length >= 4)
  assert.equal((await call('get_household')).routeLearned, true)
  assert.equal((await call('get_shopping_list')).items.length, 1)

  const recipe = await call('create_recipe', { name: 'Salat', servings: 2, ingredients: ['100 g Tomaten'] })
  const added = await call('add_recipe_to_list', { recipeId: recipe.id, portions: 4 })
  assert.equal(added[0].grams, 200)
  assert.equal(added[0].fromRecipe, true)
  await call('tick_list_item', { id: added[0].id })
  assert.equal((await call('clear_list', { onlyDone: true })).removed, 1)
  const last = (await call('get_shopping_list')).items[0]
  await call('remove_list_item', { id: last.id })
  assert.equal((await call('clear_list', { onlyDone: false })).removed, 0)
  assert.ok(db)
})

test('foods, own products and Mahlzeiten', async () => {
  const { call } = await agent()
  const found = await call('search_foods', { query: 'Haferflocken', products: false })
  assert.ok(found.some((f: any) => f.source === 'bls'))
  const own = await call('create_own_food', { name: 'Hafer Drink', per100: { kcal: 46, protein: 1, carbs: 7, fat: 1.5 }, unit: 'ml', barcode: '9001234567890', department: 'kuehlregal' })
  assert.equal(own.id, 'own:9001234567890')
  assert.equal((await call('find_food_by_barcode', { barcode: '9001234567890' })).name, 'Hafer Drink')
  const changed = await call('update_own_food', { id: own.id, per100: { kcal: 50, protein: 1, carbs: 7, fat: 2 } })
  assert.equal(changed.per100.kcal, 50)
  assert.equal(changed.unit, 'ml') // left out, stays
  await assert.rejects(call('update_own_food', { id: found[0].id, name: 'x' }), /not an own product/)

  const meal = await call('create_meal', { name: 'Porridge', ingredients: ['60 g Haferflocken', { foodId: own.id, grams: 200 }] })
  assert.equal(meal.perPortion.kcal > 100, true)
  assert.equal((await call('update_meal', { id: meal.id, emoji: '🥣' })).ingredients.length, 2)
  assert.equal((await call('list_meals')).length, 1)
  await call('delete_meal', { id: meal.id })
  assert.equal((await call('list_meals')).length, 0)
})

test('diary: log food, recipe, Mahlzeit and estimate, change, remove', async () => {
  const { call } = await agent()
  const day = '2026-12-30'
  const food = await call('log_food', { foodId: 'bls:M111200', grams: 200, slot: 'fruehstueck', day })
  const recipe = await call('create_recipe', { name: 'Toast', servings: 2, ingredients: ['100 g Toastbrot'] })
  await call('log_recipe', { recipeId: recipe.id, portions: 1, slot: 'mittag', day })
  const meal = await call('create_meal', { name: 'Apfel Snack', ingredients: ['150 g Apfel'] })
  await call('log_meal', { mealId: meal.id, slot: 'snack', day })
  const estimate = await call('log_estimate', { name: 'Schnitzel beim Wirt', kcal: 900, protein: 40, carbs: 60, fat: 50, slot: 'abend', day })

  let diary = await call('get_diary_day', { day })
  // by meal: breakfast, lunch, dinner, snack
  assert.deepEqual(diary.entries.map((e: any) => e.source), ['produkt', 'rezept', 'schaetzung', 'mahlzeit'])
  assert.equal(diary.goalKcal, 2000)

  const doubled = await call('update_diary_entry', { id: food.id, amount: 400 })
  assert.equal(doubled.kcal, food.kcal * 2)
  assert.equal(doubled.slot, 'fruehstueck')
  await assert.rejects(call('update_diary_entry', { id: food.id, kcal: 5 }), /only be changed for estimates/)
  assert.equal((await call('update_diary_entry', { id: estimate.id, kcal: 800, slot: 'mittag' })).kcal, 800)
  await call('remove_diary_entry', { id: estimate.id })
  diary = await call('get_diary_day', { day })
  assert.equal(diary.entries.length, 3)
})

test('profile, household settings, members and invite code', async () => {
  const { call } = await agent()
  const fromBody = await call('update_profile', { name: 'Anna', body: { heightCm: 170, weightKg: 65, age: 30, sex: 'w', activity: 'leicht', aim: 'halten' } })
  assert.equal(fromBody.goalKcal % 50, 0)
  const byHand = await call('update_profile', { goalKcal: 1800 })
  assert.equal(byHand.body, null) // as in the app: a goal by hand drops the body data
  assert.equal(byHand.name, 'Anna')
  assert.deepEqual((await call('get_profile')).macros, { protein: 25, carbs: 45, fat: 30 })

  let settings = await call('update_household_settings', { route: ['brot', 'obst-gemuese'] })
  assert.equal(settings.routeLearned, true)
  settings = await call('update_household_settings', { store: 'spar' })
  assert.equal(settings.routeLearned, false) // another store forgets the learned order
  const household = await call('get_household')
  assert.equal(household.store.name, 'Spar / Eurospar')
  assert.deepEqual(household.members, [{ name: 'Anna', you: true }])
  assert.match((await call('create_invite_code')).code, /^[A-Z2-9]{6}$/)
})

test('a change made by MCP arrives through /api/sync', async () => {
  const { app, appToken, call } = await agent()
  const recipe = await call('create_recipe', { name: 'Kaiserschmarrn' })
  await call('log_estimate', { name: 'Kipferl', kcal: 200, protein: 4, carbs: 25, fat: 9, slot: 'fruehstueck', day: '2026-12-30' })
  const records = await sync(app, appToken)
  assert.equal(records.find((r) => r.kind === 'recipe' && r.id === recipe.id).data.name, 'Kaiserschmarrn')
  assert.ok(records.some((r) => r.kind === 'log' && r.data.name === 'Kipferl'))
  await call('delete_recipe', { id: recipe.id })
  assert.equal((await sync(app, appToken)).find((r) => r.id === recipe.id).deleted, true)
})

test('households are isolated, the diary stays personal inside one', async () => {
  const { app, call } = await agent()
  const recipe = await call('create_recipe', { name: 'Geheimrezept' })
  await call('log_estimate', { name: 'Anna isst', kcal: 100, protein: 1, carbs: 1, fat: 1, slot: 'snack', day: '2026-12-30' })
  const { code } = await call('create_invite_code')

  const stranger = await connect(app, await token('bert', { audience: mcpAudience }))
  await assert.rejects(stranger.call('get_recipe', { id: recipe.id }), /not found/)
  await assert.rejects(stranger.call('delete_recipe', { id: recipe.id }), /not found/)
  assert.deepEqual(await stranger.call('search_recipes'), [])

  // Carla joins Anna's household: shared recipes, but not Anna's diary
  await post(app, '/api/household/join', { code }, await token('carla'))
  const carla = await connect(app, await token('carla', { audience: mcpAudience }))
  assert.equal((await carla.call('get_recipe', { id: recipe.id })).name, 'Geheimrezept')
  assert.deepEqual((await carla.call('get_diary_day', { day: '2026-12-30' })).entries, [])
  assert.equal((await carla.call('get_household')).members.length, 2)
})

test('recipe images: base64 and URL, type and size checked on the bytes, served without login, cleaned up', async () => {
  const net: Net = {
    lookup: async (host) => [{ address: host === 'cdn.example' ? '93.184.216.34' : host === 'evil.example' ? '93.184.216.35' : '10.0.0.5' }],
    fetch: (async (url: URL) => {
      if (url.hostname === 'evil.example') return new Response(null, { status: 302, headers: { location: 'https://internal.example/secret.png' } })
      if (url.pathname === '/big.png') return new Response(new Uint8Array(5 * 1024 * 1024), { headers: { 'content-type': 'image/png' } })
      if (url.pathname === '/fake.png') return new Response('<html>not an image</html>', { headers: { 'content-type': 'image/png' } })
      return new Response(Buffer.from(PNG, 'base64'), { headers: { 'content-type': 'text/plain' } })
    }) as typeof fetch,
  }
  const { app, appToken, call, db } = await agent({ net })
  const recipe = await call('create_recipe', { name: 'Mit Bild' })

  const fromData = await call('set_recipe_image', { id: recipe.id, data: `data:image/png;base64,${PNG}` })
  assert.match(fromData.image, /^https:\/\/api\.test\/images\/[A-Za-z0-9_-]{32}\.png$/)
  const served = await app.request(new URL(fromData.image).pathname)
  assert.equal(served.status, 200)
  assert.equal(served.headers.get('content-type'), 'image/png')
  assert.deepEqual(Buffer.from(await served.arrayBuffer()), Buffer.from(PNG, 'base64'))

  const fromUrl = await call('set_recipe_image', { id: recipe.id, url: 'https://cdn.example/pic' }) // type from the bytes, not the header
  assert.match(fromUrl.image, /\.png$/)
  assert.equal((await app.request(new URL(fromData.image).pathname)).status, 404) // replaced: the old one is gone
  assert.equal((db.prepare('SELECT count(*) AS n FROM images').get() as any).n, 1)

  await assert.rejects(call('set_recipe_image', { id: recipe.id, url: 'https://cdn.example/big.png' }), /larger than 4 MB/)
  await assert.rejects(call('set_recipe_image', { id: recipe.id, url: 'https://cdn.example/fake.png' }), /Not a JPEG, PNG or WebP/)
  await assert.rejects(call('set_recipe_image', { id: recipe.id, data: Buffer.from('GIF89a....').toString('base64') }), /Not a JPEG, PNG or WebP/)
  await assert.rejects(call('set_recipe_image', { id: recipe.id, url: 'https://internal.example/x.png' }), /Address not allowed/)
  await assert.rejects(call('set_recipe_image', { id: recipe.id, url: 'https://evil.example/x.png' }), /Address not allowed/) // checked on every redirect hop
  await assert.rejects(call('set_recipe_image', { id: recipe.id, url: 'https://cdn.example/pic', data: PNG }), /either url or data/)
  await assert.rejects(call('import_recipe_from_link', { url: 'https://internal.example/rezept' }), /cannot be loaded/)

  // The app removing the picture or deleting the recipe also deletes the stored image
  await call('remove_recipe_image', { id: recipe.id })
  assert.equal((db.prepare('SELECT count(*) AS n FROM images').get() as any).n, 0)
  const again = await call('set_recipe_image', { id: recipe.id, data: PNG })
  const deleted = { kind: 'recipe', id: recipe.id, updatedAt: new Date(Date.now() + 60_000).toISOString(), deleted: true, data: null }
  await post(app, '/api/sync', { cursor: 0, changes: [deleted] }, appToken)
  assert.equal((await app.request(new URL(again.image).pathname)).status, 404)

  // The last member deleting the account takes the household's images with it
  const other = await call('create_recipe', { name: 'Noch eins' })
  await call('set_recipe_image', { id: other.id, data: PNG })
  await app.request('/api/me', { method: 'DELETE', headers: { authorization: `Bearer ${appToken}` } })
  assert.equal((db.prepare('SELECT count(*) AS n FROM images').get() as any).n, 0)
  assert.equal((await app.request('/images/not-a-valid-name.png')).status, 404)
})

test('Chefkoch and recipe links are imported like in the app', async () => {
  const html = `<script type="application/ld+json">${JSON.stringify({ '@type': 'Recipe', name: 'Gulasch', recipeYield: '4', recipeIngredient: ['500 g Rindfleisch', '2 Zwiebeln'], recipeInstructions: 'Anbraten. Schmoren.' })}</script>`
  const net: Net = { lookup: async () => [{ address: '93.184.216.34' }], fetch: (async () => new Response(html)) as typeof fetch }
  const { call } = await agent({ net })
  const imported = await call('import_recipe_from_link', { url: 'https://rezepte.example/gulasch' })
  assert.equal(imported.name, 'Gulasch')
  assert.equal(imported.source, 'https://rezepte.example/gulasch')
  assert.equal(imported.ingredients.length, 2)

  const realFetch = globalThis.fetch
  globalThis.fetch = (async (url: string | URL) => {
    const link = String(url)
    if (link.includes('/v2/recipes?')) return Response.json({ results: [{ recipe: { id: 42, title: 'Strudel', previewImageUrlTemplate: 'https://img/<format>.jpg', totalTime: 60 } }] })
    if (link.endsWith('/v2/recipes/42')) return Response.json({ title: 'Strudel', servings: 4, ingredientGroups: [{ ingredients: [{ name: 'Äpfel', amount: 1, unit: 'kg', blsKey: 'F110000' }] }], instructions: 'Rollen.', nutrition: { kCalories: 400 } })
    return new Response(null, { status: 404 })
  }) as typeof fetch
  try {
    const found = await call('discover_chefkoch_recipes', { query: 'strudel' })
    assert.deepEqual(found.map((r: any) => r.id), ['42'])
    const strudel = await call('import_chefkoch_recipe', { chefkochId: '42' })
    assert.equal(strudel.name, 'Strudel')
    assert.equal(strudel.nutrition.kcal, 400)
    await assert.rejects(call('import_chefkoch_recipe', { chefkochId: '7' }), /not found/)
  } finally {
    globalThis.fetch = realFetch
  }
})

test('server writes win over a record from a phone whose clock is ahead, and arrive through /api/sync', async () => {
  const { app, appToken, call } = await agent()
  const ahead = () => new Date(Date.now() + 5 * 60_000).toISOString()
  const fromPhone = async (kind: string, data: any) => post(app, '/api/sync', { cursor: 0, changes: [{ kind, id: data.id, updatedAt: ahead(), data }] }, appToken)
  const synced = async (kind: string, id: string) => (await sync(app, appToken)).find((r) => r.kind === kind && r.id === id)

  const created = await call('create_recipe', { name: 'Alt' })
  const stored = (await synced('recipe', created.id)).data
  await fromPhone('recipe', stored)
  const before = (await synced('recipe', created.id)).updatedAt
  assert.equal((await call('update_recipe', { id: created.id, name: 'Neu' })).name, 'Neu')
  assert.equal((await call('get_recipe', { id: created.id })).name, 'Neu')
  const after = await synced('recipe', created.id)
  assert.equal(after.data.name, 'Neu')
  assert.ok(after.updatedAt > before)

  // A new picture is not swept away right after it was stored
  await fromPhone('recipe', after.data)
  const { image } = await call('set_recipe_image', { id: created.id, data: PNG })
  assert.equal((await app.request(new URL(image).pathname)).status, 200)
  assert.equal((await synced('recipe', created.id)).data.image, image)

  await fromPhone('recipe', { ...after.data, image })
  await call('delete_recipe', { id: created.id })
  assert.equal((await synced('recipe', created.id)).deleted, true)
  await assert.rejects(call('get_recipe', { id: created.id }), /not found/)

  // The list API too
  const { token: listToken } = (await (await post(app, '/api/token', {}, appToken)).json()) as { token: string }
  await fromPhone('list', { id: 'milch', name: 'Milch', department: 'milch', done: false, addedBy: 'anna' })
  await post(app, '/api/v1/list', { items: [{ name: 'Milch', note: '2 Liter' }] }, listToken)
  assert.equal((await synced('list', 'milch')).data.note, '2 Liter')
})

test('plan_recipe tells what it replaced', async () => {
  const { call, client } = await agent()
  const first = await call('create_recipe', { name: 'Gulasch' })
  const second = await call('create_recipe', { name: 'Linsencurry' })
  const planned = await call('plan_recipe', { recipeId: first.id, day: '2027-01-04', addToList: false })
  assert.equal(planned.replaced, null)
  const again = await call('plan_recipe', { recipeId: second.id, day: '2027-01-04', addToList: false })
  assert.deepEqual(again.replaced, { ...planned.entry, recipe: 'Gulasch' })
  assert.equal(again.entry.recipe, 'Linsencurry')
  const tool = (await client.listTools()).tools.find((t) => t.name === 'plan_recipe')!
  assert.equal(tool.annotations?.destructiveHint, true)
})

test('stored pictures have a limit per household, replacing still works when it fits', async () => {
  const { call, db } = await agent()
  const full = await call('create_recipe', { name: 'Großes Bild' })
  const other = await call('create_recipe', { name: 'Anderes' })
  const { household_id: householdId } = db.prepare("SELECT household_id FROM household_members WHERE user_id = 'anna'").get() as any
  // A stored picture of 200 MB less 10 bytes, counted by its size column
  db.prepare("INSERT INTO images (id, household_id, recipe_id, type, data, size, created_at) VALUES ('big', ?, ?, 'png', x'00', ?, '2026-12-30')").run(householdId, full.id, HOUSEHOLD_IMAGE_BYTES - 10)
  await assert.rejects(call('set_recipe_image', { id: other.id, data: PNG }), /stored pictures are full \(200 MB/)
  const replaced = await call('set_recipe_image', { id: full.id, data: PNG }) // its own picture does not count
  assert.match(replaced.image, /\.png$/)
  assert.equal((db.prepare("SELECT count(*) AS n FROM images WHERE id = 'big'").get() as any).n, 0)
  assert.ok(await call('set_recipe_image', { id: other.id, data: PNG }))
})

test('settings: read and change preferences, see the AI connection but never the key', async () => {
  const { app, appToken, call } = await agent({ keySecret: randomBytes(32), net: { lookup: async () => [{ address: '93.184.216.34' }] } })
  const key = 'sk-agent-must-not-see-4711'
  assert.deepEqual(await call('get_settings'), { appearance: 'system', bunnyMoments: 'leise', nudges: true, reminders: true, photoMode: 'device', ai: { buddy: { connected: false }, photos: { connected: false } } })
  await post(app, '/api/ai/connections/buddy', { provider: 'anthropic', key }, appToken)

  const changed = await call('update_settings', { appearance: 'dark', reminders: false, photoMode: 'same' })
  assert.deepEqual(changed, { appearance: 'dark', bunnyMoments: 'leise', nudges: true, reminders: false, photoMode: 'same', ai: { buddy: { connected: true, provider: 'Anthropic' }, photos: { connected: false } } })
  assert.ok(!JSON.stringify(changed).includes('4711'))

  // The phone gets the change with its next sync, as single records
  const records = ((await (await post(app, '/api/sync', { cursor: 0, changes: [], kinds: ['setting'] }, appToken)).json()) as any).records
  assert.deepEqual(records.map((r: any) => r.data).sort((a: any, b: any) => a.id.localeCompare(b.id)), [{ id: 'appearance', value: 'dark' }, { id: 'photoMode', value: 'same' }, { id: 'reminders', value: false }])

  // No way to touch keys, providers or addresses
  for (const args of [{ key }, { provider: 'custom' }, { baseUrl: 'https://evil.example.com' }, { ai: { buddy: null } }]) await assert.rejects(call('update_settings', args))
  await assert.rejects(call('update_settings', {}), /at least one/)
  assert.ok(!TOOLS.some((t) => /key|provider|address/i.test(t.name)))
})
