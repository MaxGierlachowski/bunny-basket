import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isWater } from './foods.ts'
import { addItems, finishTrip, ingredientsFromItems, planEntry, tick } from './rules.ts'
import type { ListItem } from './types.ts'

const item = (id: string, extra: Partial<ListItem> = {}): ListItem => ({ id, name: id, department: 'obst-gemuese', done: false, ...extra })

test('adding to the list sums amounts of open items only', () => {
  const list = [item('milch', { grams: 500, note: 'Bio', addedBy: 'anna' }), item('brot', { done: true, grams: 1 })]
  const [milk, bread] = addItems(list, [{ foodId: 'milch', name: 'Milch', department: 'kuehlregal', grams: 250 }, { name: 'brot', department: 'brot' }], 'bert')
  assert.deepEqual([milk.grams, milk.note, milk.addedBy, milk.name], [750, 'Bio', 'anna', 'milch'])
  assert.deepEqual([bread.grams, bread.done, bread.addedBy], [undefined, false, 'bert'])
})

test('ticking keeps the first time, unticking forgets it', () => {
  const once = tick(item('a'), true, 't1')
  assert.equal(tick(once, true, 't2').doneAt, 't1')
  assert.equal(tick(once, false, 't3').doneAt, undefined)
})

test('finishing a trip learns the route from five ticked items', () => {
  const ticked = (id: string, department: ListItem['department'], at: string) => item(id, { department, done: true, doneAt: at })
  const four = [ticked('a', 'brot', '3'), ticked('b', 'obst-gemuese', '1'), ticked('c', 'eier', '2'), ticked('d', 'brot', '4'), item('open')]
  assert.equal(finishTrip(four).settings, undefined)
  const five = [...four, ticked('e', 'tiefkuehl', '5')]
  const { bought, settings } = finishTrip(five, { id: 'settings', store: 'spar' })
  assert.equal(bought.length, 5)
  assert.deepEqual(settings, { id: 'settings', store: 'spar', route: ['obst-gemuese', 'eier', 'brot', 'tiefkuehl'] })
})

test('planning into a taken slot replaces the entry', () => {
  const plan = [{ id: 'x', day: '2026-12-31', slot: 'abend' as const, recipeId: 'a', portions: 2 }]
  assert.equal(planEntry(plan, 'b', '2026-12-31', 'abend', 3).id, 'x')
  assert.notEqual(planEntry(plan, 'b', '2026-12-31', 'mittag', 3).id, 'x')
})

test('unknown ingredients become one own food, water is left out', () => {
  const items = [{ text: '1 Zauberpulver', name: 'Zauberpulver', grams: 5 }, { text: 'Zauberpulver', name: 'Zauberpulver' }, { text: 'Wasser', name: 'Wasser', grams: 200 }]
  const { ingredients, newFoods } = ingredientsFromItems(items, [], new Map())
  assert.deepEqual(ingredients.map((i) => [i.foodId, i.grams]), [['own-zauberpulver', 5], ['own-zauberpulver', 0]])
  assert.equal(newFoods.length, 1)
})

test('water in any spelling is water, a melon is not', () => {
  assert.ok(isWater('Mineralwasser still') && isWater('Wasser') && isWater('Leitungswasser'))
  assert.equal(isWater('Wassermelone'), false)
})
