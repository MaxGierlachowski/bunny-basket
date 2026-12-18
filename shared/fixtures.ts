import type { Food, Recipe } from './types.ts'

export const foods = new Map<string, Food>(
  [
    { id: 'tortilla', name: 'Weizentortilla', per100: { kcal: 300, protein: 8, carbs: 50, fat: 7 }, department: 'brot' },
    { id: 'ei', name: 'Ei', per100: { kcal: 150, protein: 13, carbs: 1, fat: 10 }, department: 'eier' },
    { id: 'linsen', name: 'Rote Linsen', per100: { kcal: 340, protein: 24, carbs: 50, fat: 2 }, department: 'trocken' },
    { id: 'kokosmilch', name: 'Kokosmilch', per100: { kcal: 180, protein: 2, carbs: 3, fat: 18 }, department: 'konserven' },
    { id: 'zwiebel', name: 'Zwiebel', per100: { kcal: 40, protein: 1, carbs: 9, fat: 0 }, department: 'obst-gemuese' },
  ].map((f): [string, Food] => [f.id, f as Food]),
)

export const curry: Recipe = {
  id: 'curry',
  name: 'Rotes Linsencurry',
  servings: 4,
  category: 'alltag',
  ingredients: [
    { foodId: 'linsen', grams: 250 },
    { foodId: 'kokosmilch', grams: 400 },
    { foodId: 'zwiebel', grams: 150 },
  ],
  steps: [],
}
