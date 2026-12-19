import assert from 'node:assert/strict'
import { test } from 'node:test'
import { matchFood, parseIngredient } from './ingredients.ts'

test('parses amounts and units', () => {
  assert.deepEqual(parseIngredient('200 g Mehl'), { grams: 200, name: 'Mehl' })
  assert.deepEqual(parseIngredient('1,5 kg Kartoffeln'), { grams: 1500, name: 'Kartoffeln' })
  assert.deepEqual(parseIngredient('2 EL Olivenöl'), { grams: 30, name: 'Olivenöl' })
  assert.deepEqual(parseIngredient('1 Liter Milch'), { grams: 1000, name: 'Milch' })
  assert.deepEqual(parseIngredient('2 Eier'), { grams: 120, name: 'Eier' })
  assert.deepEqual(parseIngredient('Salz und Pfeffer'), { name: 'Salz und Pfeffer' })
})

test('matches foods by name', () => {
  assert.match(matchFood('rote Linsen')?.name ?? '', /Linse/)
  assert.match(matchFood('1 Prise Salz'.replace(/^\S+ \S+ /, ''))?.name ?? '', /salz/i)
  assert.equal(matchFood('Xylophonbrei'), undefined)
})
