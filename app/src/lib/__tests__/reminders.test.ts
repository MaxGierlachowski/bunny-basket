import type { ListItem, PlanEntry, Recipe } from '@shared/types.ts'
import { plannedReminders } from '../reminders'

jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn(), SchedulableTriggerInputTypes: { DATE: 'date' } }))
jest.mock('@/store', () => ({ alive: (rows: object) => Object.values(rows), useApp: { getState: () => ({}) } }))
jest.mock('@/store/settings', () => ({ useSettings: { getState: () => ({ reminders: true }) } }))

const recipe = (id: string, category: Recipe['category']): Recipe => ({ id, name: id, servings: 2, category, ingredients: [], steps: [] })

test('reminders for prep, planned meals, Sunday and shopping', () => {
  const recipes = new Map([
    ['Chili', recipe('Chili', 'prep')],
    ['Curry', recipe('Curry', 'alltag')],
  ])
  const plan: PlanEntry[] = [
    { id: '1', day: '2026-12-21', slot: 'abend', recipeId: 'Curry', portions: 2 },
    { id: '2', day: '2026-12-22', slot: 'mittag', recipeId: 'Chili', portions: 6 },
  ]
  const list: ListItem[] = [{ id: 'milch', name: 'Milch', department: 'kuehlregal', done: false }]
  // Saturday morning
  const reminders = plannedReminders(plan, recipes, list, new Date(2026, 11, 19, 8, 0))
  const titles = reminders.map((r) => `${r.at.getDate()} ${r.at.getHours()} ${r.title}`)
  expect(titles).toContain('21 9 Heute geplant')
  expect(titles).toContain('22 9 Heute wird gepreppt')
  expect(titles).toContain('20 18 Die neue Woche')
  expect(titles).toContain('19 16 Einkaufen')
})
