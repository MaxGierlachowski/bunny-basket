import type { Food, ListItem, PlanEntry, Recipe } from '@shared/types.ts'

/** Starter data until the catalogue and sync come from the server. */
export const seedFoods: Food[] = [
  { id: 'haferflocken', name: 'Haferflocken', per100: { kcal: 370, protein: 13, carbs: 59, fat: 7 }, department: 'fruehstueck' },
  { id: 'beeren', name: 'Beeren (TK)', per100: { kcal: 45, protein: 1, carbs: 8, fat: 0 }, department: 'tiefkuehl' },
  { id: 'skyr', name: 'Skyr Natur', per100: { kcal: 63, protein: 11, carbs: 4, fat: 0 }, department: 'kuehlregal' },
  { id: 'linsen', name: 'Rote Linsen', per100: { kcal: 340, protein: 24, carbs: 50, fat: 2 }, department: 'trocken' },
  { id: 'kokosmilch', name: 'Kokosmilch', per100: { kcal: 180, protein: 2, carbs: 3, fat: 18 }, department: 'konserven' },
  { id: 'zwiebel', name: 'Zwiebel', per100: { kcal: 40, protein: 1, carbs: 9, fat: 0 }, department: 'obst-gemuese' },
  { id: 'paprika', name: 'Paprika', per100: { kcal: 30, protein: 1, carbs: 6, fat: 0 }, department: 'obst-gemuese' },
  { id: 'bohnen', name: 'Kidneybohnen', per100: { kcal: 95, protein: 7, carbs: 13, fat: 1 }, department: 'konserven' },
  { id: 'tortilla', name: 'Weizentortilla', per100: { kcal: 300, protein: 8, carbs: 50, fat: 7 }, department: 'brot' },
  { id: 'ei', name: 'Eier', per100: { kcal: 150, protein: 13, carbs: 1, fat: 10 }, department: 'eier' },
]

export const seedRecipes: Recipe[] = [
  { id: 'oats', name: 'Overnight Oats mit Beeren', servings: 1, category: 'fruehstueck', ingredients: [{ foodId: 'haferflocken', grams: 60 }, { foodId: 'skyr', grams: 150 }, { foodId: 'beeren', grams: 100 }], steps: [] },
  { id: 'curry', name: 'Rotes Linsencurry', servings: 4, category: 'alltag', ingredients: [{ foodId: 'linsen', grams: 250 }, { foodId: 'kokosmilch', grams: 400 }, { foodId: 'zwiebel', grams: 150 }], steps: [] },
  { id: 'chili', name: 'Chili sin Carne', servings: 8, category: 'prep', ingredients: [{ foodId: 'bohnen', grams: 800 }, { foodId: 'paprika', grams: 400 }, { foodId: 'zwiebel', grams: 300 }], steps: [] },
]

export const seedPlan: PlanEntry[] = [
  { id: 'p1', day: '2026-12-21', slot: 'mittag', recipeId: 'curry', portions: 2 },
  { id: 'p2', day: '2026-12-22', slot: 'abend', recipeId: 'chili', portions: 2 },
  { id: 'p3', day: '2026-12-23', slot: 'fruehstueck', recipeId: 'oats', portions: 2 },
]

export const seedList: ListItem[] = [
  { id: 'ei', name: 'Eier', department: 'eier', done: false },
  { id: 'tortilla', name: 'Weizentortilla', department: 'brot', done: false },
]
