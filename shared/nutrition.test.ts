import assert from 'node:assert/strict'
import { test } from 'node:test'
import { foods, curry } from './fixtures.ts'
import { goalFor, macroGrams, nutrientsOf, perPortion, round } from './nutrition.ts'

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
