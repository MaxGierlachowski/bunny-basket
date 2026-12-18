import { grams, kcal } from '../format'

test('kcal and grams use Austrian number format', () => {
  expect(kcal(1380.4)).toBe('1.380 kcal')
  expect(grams(1500)).toBe('1,5 kg')
  expect(grams(250)).toBe('250 g')
  expect(grams()).toBe('')
})
