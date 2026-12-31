import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BLS_FOODS, bestFood, gramsFor, searchFoods, shortName } from './foods.ts'

const names = (query: string, n = 3) => searchFoods(query, [], n).map((f) => f.name)

test('the BLS is loaded without water', () => {
  assert.ok(BLS_FOODS.length > 7000)
  assert.ok(!BLS_FOODS.some((f) => /^Trinkwasser/.test(f.name)))
})

test('search finds everyday foods and drinks first', () => {
  assert.match(names('Kaffee')[0], /^Kaffee \(Getränk\)/)
  assert.match(names('Feta')[0], /^Feta/)
  assert.match(names('Ei')[0], /^Hühnerei/)
  assert.match(names('Topfen')[0], /Speisequark/)
  assert.match(names('Paprika')[0], /^Gemüsepaprika/)
  assert.match(names('Kaffee mit Milch')[0], /^Kaffee \(Getränk\) mit Milch/)
  assert.match(names('Milch')[0], /^Vollmilch frisch/)
  assert.equal(searchFoods('Kaffee')[0].unit, 'ml')
})

test('search shows the basic food before dishes, and dishes when they are asked for', () => {
  assert.deepEqual(names('rote linsen'), ['Linse rot reif', 'Linse rot, reif, gekocht', 'Rote-Linsensuppe mit Koriander'])
  assert.match(names('Linsensuppe')[0], /^Linsensuppe/)
  assert.equal(names('Süßkartoffel')[0], 'Batate/Süßkartoffel, roh')
  assert.equal(names('Tomaten')[0], 'Tomate roh')
})

test('own foods come before the BLS', () => {
  const own = { id: 'own-feta', name: 'Feta vom Bauern', source: 'own' as const, department: 'kuehlregal' as const, per100: { kcal: 250, protein: 15, carbs: 1, fat: 20 } }
  assert.equal(searchFoods('feta', [own])[0].id, 'own-feta')
})

test('recipe ingredients find a food', () => {
  for (const [name, expected] of [['Zwiebel(n)', /zwiebel/i], ['Knoblauchzehe(n)', /Knoblauch/], ['Kokosmilch', /Kokos/], ['Salz', /salz/i], ['Milch', /milch/i]] as const) {
    assert.match(bestFood(name)?.name ?? '', expected, name)
  }
})

test('grams from units and pieces', () => {
  assert.equal(gramsFor(2, 'EL', 'Öl'), 30)
  assert.equal(gramsFor(1, 'Liter', 'Milch'), 1000)
  assert.equal(gramsFor(2, '', 'Zwiebel(n)'), 160)
  assert.equal(gramsFor(1, 'Prise', 'Salz'), 1)
  assert.equal(gramsFor(1, '', 'Drachenfrucht'), undefined)
})

test('short names drop the fine print', () => {
  assert.equal(shortName({ name: 'Feta mind. 45 % Fett i. Tr.', source: 'bls' }), 'Feta')
  assert.equal(shortName({ name: 'Erdbeere roh', source: 'bls' }), 'Erdbeere')
})
