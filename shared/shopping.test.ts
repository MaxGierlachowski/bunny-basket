import assert from 'node:assert/strict'
import { test } from 'node:test'
import { curry, foods } from './fixtures.ts'
import { mergeIntoList, planToList } from './shopping.ts'

const recipes = new Map([[curry.id, curry]])

test('planned portions are scaled and the same food is merged', () => {
  const plan = [
    { id: '1', day: '2026-12-21', slot: 'mittag' as const, recipeId: 'curry', portions: 2 },
    { id: '2', day: '2026-12-23', slot: 'abend' as const, recipeId: 'curry', portions: 2 },
  ]
  const linsen = planToList(plan, recipes, foods).find((i) => i.id === 'linsen')
  assert.equal(linsen?.grams, 250)
  assert.equal(linsen?.department, 'trocken')
})

test('adding to an open item adds the amounts, done items stay as they are', () => {
  const list = [{ id: 'ei', name: 'Ei', grams: 120, department: 'eier' as const, done: false }]
  const merged = mergeIntoList(list, [{ id: 'ei', name: 'Ei', grams: 60, department: 'eier', done: false }])
  assert.equal(merged.length, 1)
  assert.equal(merged[0].grams, 180)
  assert.equal(list[0].grams, 120)
})
