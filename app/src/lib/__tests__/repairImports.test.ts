import { slug } from '@shared/catalog.ts'
import type { Food, Recipe } from '@shared/types.ts'
import { alive, useApp } from '@/store'
import { repairImports } from '../repairImports'

jest.mock('@/store/storage', () => ({ storage: undefined }))
jest.mock('@/store/settings', () => ({ useSettings: { getState: () => ({}) } }))
jest.mock('../analytics', () => ({ track: jest.fn() }))
jest.mock('../health', () => ({ deleteMeal: jest.fn(), writeMeal: jest.fn() }))

const imported = (name: string): Food => ({ id: `own-${slug(name)}`, name, source: 'own', department: 'sonstiges', per100: { kcal: 0, protein: 0, carbs: 0, fat: 0 } })
const foodNames = () => alive(useApp.getState().food).map((f) => f.name)

const honey = imported('/4 cup honey')
const marmalade = imported('Ounces orange marmalade (1 jar)')
const salt = imported('Teaspoon salt')
const ham = imported('Bone-in spiral ham (fully cooked, 4.3 kg (9.5 pounds))')
const drippings = imported('Ham drippings (from the pan)')
const mine: Food = { ...imported('Teaspoon of love'), id: 'own-abc123' }

const recipe: Recipe = {
  id: 'glaze', name: 'Ham', servings: 10, category: 'alltag', steps: [],
  ingredients: [
    { foodId: ham.id, grams: 100, text: '1 bone-in spiral ham (fully cooked, 4.3 kg (9.5 pounds))' },
    { foodId: drippings.id, grams: 100, text: 'ham drippings (from the pan)' },
    { foodId: marmalade.id, grams: 100, text: '1 1/2 cups brown sugar' },
    { foodId: honey.id, grams: 100, text: '1/4 cup honey' },
    { foodId: honey.id, grams: 100, text: '2 tablespoon water (to make cornstarch slurry)' },
    { foodId: mine.id, grams: 40 },
  ],
}

beforeEach(() => {
  useApp.getState().reset()
  useApp.getState().putMany('food', [honey, marmalade, salt, ham, drippings, mine])
})

test('reads broken imports again and removes only the foods they made up', () => {
  useApp.getState().put('recipe', recipe)
  repairImports()

  const { ingredients } = useApp.getState().recipe.glaze
  expect(ingredients.map((i) => i.grams)).toEqual([4300, 0, 300, 83, 40])
  expect(ingredients[1].foodId).toBe(drippings.id)
  expect(ingredients[2].foodId).toMatch(/^bls:/)
  expect(foodNames()).toEqual([drippings.name, mine.name])
})

test('keeps what a Mahlzeit uses and changes nothing the second time', () => {
  useApp.getState().put('meal', { id: 'm', name: 'Tee', ingredients: [{ foodId: honey.id, grams: 10 }] })
  repairImports()
  expect(foodNames()).toContain(honey.name)
  const before = useApp.getState()
  repairImports()
  expect(useApp.getState()).toBe(before)
})
