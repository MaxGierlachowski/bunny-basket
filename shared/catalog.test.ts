import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CATALOG, STARTER_RECIPES } from './catalog.ts'

test('catalogue ids are unique and starter recipes only use known foods', () => {
  const ids = new Set(CATALOG.map((f) => f.id))
  assert.equal(ids.size, CATALOG.length)
  for (const recipe of STARTER_RECIPES) for (const i of recipe.ingredients) assert.ok(ids.has(i.foodId), `${recipe.id}: ${i.foodId}`)
})
