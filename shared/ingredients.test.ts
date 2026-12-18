import assert from 'node:assert/strict'
import { test } from 'node:test'
import { matchFood, parseIngredient } from './ingredients.ts'
import { foods } from './fixtures.ts'

test('parses amounts and units', () => {
  assert.deepEqual(parseIngredient('200 g Mehl'), { grams: 200, name: 'Mehl' })
  assert.deepEqual(parseIngredient('1,5 kg Kartoffeln'), { grams: 1500, name: 'Kartoffeln' })
  assert.deepEqual(parseIngredient('2 EL Olivenöl'), { grams: 30, name: 'Olivenöl' })
  assert.deepEqual(parseIngredient('½ TL Salz'), { grams: 3, name: 'Salz' })
  assert.deepEqual(parseIngredient('2 Eier'), { name: 'Eier' })
  assert.deepEqual(parseIngredient('Salz und Pfeffer'), { name: 'Salz und Pfeffer' })
})

test('matches foods by name', () => {
  assert.equal(matchFood('300 g rote Linsen', foods.values())?.id, 'linsen')
  assert.equal(matchFood('Zwiebeln', foods.values())?.id, 'zwiebel')
  assert.equal(matchFood('Drachenfrucht', foods.values()), undefined)
})
