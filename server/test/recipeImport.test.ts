import assert from 'node:assert/strict'
import { test } from 'node:test'
import { minutesOf, parseRecipeHtml } from '../src/recipeImport.ts'
import { itemOf, stepsOf } from '../src/chefkoch.ts'
import { departmentOf, toFood } from '../src/products.ts'

test('reads a JSON-LD recipe inside a graph', () => {
  const html = `<html><script type="application/ld+json">${JSON.stringify({
    '@graph': [{ '@type': 'WebPage' }, {
      '@type': ['Recipe'], name: 'Kaiserschmarrn &amp; Röster', recipeYield: '4 Portionen', totalTime: 'PT1H5M', image: ['https://x/img.jpg'],
      recipeIngredient: ['250 ml Milch', '4 Eier'],
      recipeInstructions: [{ '@type': 'HowToSection', itemListElement: [{ '@type': 'HowToStep', text: 'Teig <b>rühren</b>.' }] }, { '@type': 'HowToStep', text: 'Backen.' }],
    }],
  })}</script></html>`
  assert.deepEqual(parseRecipeHtml(html, 'https://x/r'), {
    name: 'Kaiserschmarrn & Röster', servings: 4, minutes: 65, image: 'https://x/img.jpg', source: 'https://x/r',
    items: [{ text: '250 ml Milch', name: 'Milch', grams: 250 }, { text: '4 Eier', name: 'Eier', grams: 240 }], steps: ['Teig rühren .', 'Backen.'],
  })
  assert.equal(parseRecipeHtml('<html></html>', 'https://x'), null)
  assert.equal(minutesOf('PT20M'), 20)
})

test('maps Open Food Facts products to foods', () => {
  const food = toFood({ code: '9001', product_name: 'Skyr', brands: 'Ja! Natürlich', categories_tags: ['en:dairies', 'en:yogurts'], nutriments: { 'energy-kcal_100g': 63, proteins_100g: 11, carbohydrates_100g: 4, fat_100g: 0.2 } })
  assert.deepEqual(food, { id: 'off:9001', name: 'Skyr', brand: 'Ja! Natürlich', source: 'off', barcode: '9001', department: 'kuehlregal', per100: { kcal: 63, protein: 11, carbs: 4, fat: 0.2 } })
  const coffee = toFood({ code: '42', product_name: 'Krönung', brands: 'xx:jacobs', quantity: '1 l', nutriments: {} })
  assert.equal(coffee?.brand, 'jacobs')
  assert.equal(coffee?.unit, 'ml')
  assert.equal(toFood({ code: '1' }), null)
  assert.equal(departmentOf(['en:pastas']), 'trocken')
})

test('Chefkoch ingredients get grams, unknown amounts stay small', () => {
  assert.deepEqual(itemOf({ amount: 1, unit: 'Liter', name: 'Milch', blsKey: 'M111300' }), { text: '1 Liter Milch', name: 'Milch', grams: 1000, bls: 'M111300' })
  assert.equal(itemOf({ amount: 0, unit: '', name: 'Salz' }).grams, 5)
  assert.equal(itemOf({ amount: 1, unit: 'Pck.', name: 'Eierspätzle', usageInfo: '(400 g)' }).grams, 400)
  assert.equal(itemOf({ amount: 3, unit: 'EL', name: 'Gouda', usageInfo: ', gerieben' }).text, '3 EL Gouda, gerieben')
  assert.equal(itemOf({ amount: 2, unit: 'Prise(n)', name: 'Salz' }).grams, 1)
  assert.deepEqual(stepsOf('Erst schneiden.\n\nDann  kochen.'), ['Erst schneiden.', 'Dann kochen.'])
})
