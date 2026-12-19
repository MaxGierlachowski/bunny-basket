import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LEGACY_FOODS } from './catalog.ts'

test('legacy food ids are unique', () => {
  assert.equal(new Set(LEGACY_FOODS.map((f) => f.id)).size, LEGACY_FOODS.length)
})
