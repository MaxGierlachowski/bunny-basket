import assert from 'node:assert/strict'
import { test } from 'node:test'
import { STORES, routeFromTrip, sortByRoute } from './aisles.ts'
import type { ListItem } from './types.ts'

const item = (id: string, department: ListItem['department'], done = false): ListItem => ({ id, name: id, department, done })

test('items follow the store route, unknown departments and done items last', () => {
  const list = [item('chips', 'suesses'), item('seife', 'sonstiges'), item('apfel', 'obst-gemuese', true), item('milch', 'kuehlregal'), item('banane', 'obst-gemuese')]
  assert.deepEqual(sortByRoute(list, STORES.billa.route).map((i) => i.id), ['banane', 'milch', 'chips', 'seife', 'apfel'])
})

test('every preset is an Austrian chain with a route', () => {
  assert.ok(Object.values(STORES).every((s) => s.route.length > 10))
  assert.ok(['billa', 'spar', 'hofer', 'lidl'].every((id) => id in STORES))
})

test('a trip gives the order departments were ticked off', () => {
  assert.deepEqual(routeFromTrip([item('a', 'brot'), item('b', 'obst-gemuese'), item('c', 'brot')]), ['brot', 'obst-gemuese'])
})
