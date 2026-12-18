import assert from 'node:assert/strict'
import { test } from 'node:test'
import { minutesOf, parseRecipeHtml } from '../src/recipeImport.ts'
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
    ingredients: ['250 ml Milch', '4 Eier'], steps: ['Teig rühren .', 'Backen.'],
  })
  assert.equal(parseRecipeHtml('<html></html>', 'https://x'), null)
  assert.equal(minutesOf('PT20M'), 20)
})

test('maps Open Food Facts products to foods', () => {
  const food = toFood({ code: '9001', product_name: 'Skyr', brands: 'Ja! Natürlich', categories_tags: ['en:dairies', 'en:yogurts'], nutriments: { 'energy-kcal_100g': 63, proteins_100g: 11, carbohydrates_100g: 4, fat_100g: 0.2 } })
  assert.deepEqual(food, { id: 'off:9001', name: 'Skyr (Ja! Natürlich)', barcode: '9001', department: 'kuehlregal', per100: { kcal: 63, protein: 11, carbs: 4, fat: 0.2 } })
  assert.equal(toFood({ code: '1' }), null)
  assert.equal(departmentOf(['en:pastas']), 'trocken')
})
