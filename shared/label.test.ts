import assert from 'node:assert/strict'
import { test } from 'node:test'
import { numberIn, parseLabelText } from './label.ts'

test('numberIn takes the number before the unit', () => {
  assert.equal(numberIn('1.046 kJ / 250 kcal', 'kcal'), 250)
  assert.equal(numberIn('11,0 g'), 11)
  assert.equal(numberIn(undefined), 0)
})

test('a table read row by row', () => {
  const text = ['Nährwerte pro 100 g', 'Energie 1046 kJ / 250 kcal', 'Fett 0,2 g', 'davon gesättigte Fettsäuren 0,1 g', 'Kohlenhydrate 24 g', 'davon Zucker 22 g', 'Eiweiß 1,2 g', 'Salz 1,8 g']
  assert.deepEqual(parseLabelText(text), { unit: 'g', kcal: 250, fat: 0.2, carbs: 24, protein: 1.2 })
})

test('label column and value column as separate blocks', () => {
  const blocks = ['Durchschnittliche Nährwerte\nEnergie\nFett\ndavon gesättigte Fettsäuren\nKohlenhydrate\ndavon Zucker\nEiweiß\nSalz', 'pro 100 g\n427 kJ\n101 kcal\n0,1 g\n<0,1 g\n23 g\n22 g\n1,2 g\n1,8 g']
  assert.deepEqual(parseLabelText(blocks), { unit: 'g', kcal: 101, fat: 0.1, carbs: 23, protein: 1.2 })
})

test('drinks are per 100 ml', () => {
  assert.equal(parseLabelText(['pro 100 ml', 'Energie 180 kJ / 42 kcal', 'Kohlenhydrate 10,6 g'])?.unit, 'ml')
})

test('text without a table gives null', () => {
  assert.equal(parseLabelText(['Tomatenketchup', 'Hofer', '500 ml']), null)
})
