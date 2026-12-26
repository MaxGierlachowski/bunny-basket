import assert from 'node:assert/strict'
import { test } from 'node:test'
import { foods, curry } from './fixtures.ts'
import { goalFor, isUncounted, macroGrams, nutrientsOf, perPortion, round } from './nutrition.ts'
import type { Food } from './types.ts'

test('a Mahlzeit sums its ingredients per portion', () => {
  const burrito = [{ foodId: 'tortilla', grams: 60 }, { foodId: 'ei', grams: 120 }]
  assert.deepEqual(round(nutrientsOf(burrito, foods)), { kcal: 360, protein: 20, carbs: 31, fat: 16 })
})

test('unknown foods count as zero', () => {
  assert.equal(nutrientsOf([{ foodId: 'nope', grams: 100 }], foods).kcal, 0)
})

test('a recipe portion is the total divided by servings', () => {
  assert.equal(Math.round(perPortion(curry.ingredients, curry.servings, foods).kcal), 408)
})

test('goal and macro grams', () => {
  assert.equal(goalFor({ heightCm: 170, weightKg: 64, age: 31, sex: 'w', activity: 'leicht', aim: 'halten' }), 1900)
  assert.deepEqual(macroGrams(2000, { protein: 25, carbs: 45, fat: 30 }), { protein: 125, carbs: 225, fat: 67 })
})

test('an open amount is not counted', () => {
  const flour: Food = { id: 'mehl', name: 'Mehl', source: 'bls', department: 'backen', per100: { kcal: 350, protein: 10, carbs: 70, fat: 1 } }
  const salt: Food = { ...flour, id: 'salz', name: 'Salz', per100: { kcal: 0, protein: 0, carbs: 0, fat: 0 } }
  assert.equal(isUncounted({ foodId: 'mehl', grams: 0 }, flour), true)
  assert.equal(isUncounted({ foodId: 'mehl', grams: 100 }, flour), false)
  assert.equal(isUncounted({ foodId: 'salz', grams: 0 }, salt), false)
  assert.equal(isUncounted({ foodId: 'x', grams: 0 }, { ...salt, source: 'own' }), true)
})
