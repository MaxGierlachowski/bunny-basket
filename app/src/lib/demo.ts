// Demo mode: the whole app without an account. The store is filled with made-up sample data (German or
// English, like the app) and nothing is synced; nothing leaves the device. It exists so that anyone, app
// reviewers included, can look at everything without signing up. "Demo beenden" in the settings clears it.
import { LEGACY_FOODS } from '@shared/catalog.ts'
import { recipePortion } from '@shared/nutrition.ts'
import type { Food, Ingredient, ListItem, LogEntry, Meal, MealSlot, PlanEntry, Recipe, RecipeCategory } from '@shared/types.ts'
import { useApp } from '@/store'
import { useSettings } from '@/store/settings'
import { addDays, today } from './days'
import { L } from './i18n'

export const DEMO_USER = 'demo'
const PARTNER = 'demo-partner'

const FOOD_NAMES: Record<string, string> = {
  haferflocken: 'Rolled oats', skyr: 'Skyr', 'beeren-tk': 'Frozen berries', honig: 'Honey', 'rote-linsen': 'Red lentils',
  kokosmilch: 'Coconut milk', zwiebeln: 'Onions', 'gehackte-tomaten': 'Chopped tomatoes', ingwer: 'Ginger', 'curry-pulver': 'Curry powder',
  reis: 'Rice', kidneybohnen: 'Kidney beans', mais: 'Sweetcorn', paprika: 'Peppers', 'passierte-tomaten': 'Passata',
  paprikapulver: 'Paprika powder', weizentortillas: 'Wheat tortillas', eier: 'Eggs', gouda: 'Gouda', spaghetti: 'Spaghetti',
  pesto: 'Pesto', cherrytomaten: 'Cherry tomatoes', parmesan: 'Parmesan', huehnerbrust: 'Chicken breast', basmatireis: 'Basmati rice',
  brokkoli: 'Broccoli', karotten: 'Carrots', sojasauce: 'Soy sauce', magertopfen: 'Quark', walnuesse: 'Walnuts', kartoffeln: 'Potatoes',
  zucchini: 'Courgette', 'rote-zwiebeln': 'Red onions', feta: 'Feta', olivenoel: 'Olive oil', bananen: 'Bananas', milch: 'Milk',
}

type Spec = { id: string; de: string; en: string; servings: number; category: RecipeCategory; minutes: number; emoji: string; ingredients: [string, number][]; steps: [string, string][]; freezable?: boolean; favorite?: boolean }

const RECIPES: Spec[] = [
  {
    id: 'demo-overnight-oats', de: 'Overnight Oats mit Beeren', en: 'Overnight oats with berries', servings: 1, category: 'fruehstueck', minutes: 5, emoji: 'bowl-with-spoon', favorite: true,
    ingredients: [['haferflocken', 60], ['skyr', 150], ['beeren-tk', 100], ['honig', 10]],
    steps: [
      ['Haferflocken, Skyr und einen Schuss Wasser in ein Glas geben und verrühren.', 'Stir oats, skyr and a splash of water together in a jar.'],
      ['Beeren darauf verteilen, mit Honig beträufeln.', 'Top with the berries and drizzle with honey.'],
      ['Über Nacht in den Kühlschrank stellen.', 'Leave in the fridge overnight.'],
    ],
  },
  {
    id: 'demo-linsencurry', de: 'Rotes Linsencurry', en: 'Red lentil curry', servings: 4, category: 'alltag', minutes: 30, emoji: 'curry-rice', favorite: true,
    ingredients: [['rote-linsen', 250], ['kokosmilch', 400], ['zwiebeln', 150], ['gehackte-tomaten', 400], ['ingwer', 20], ['curry-pulver', 10], ['reis', 250]],
    steps: [
      ['Zwiebel und Ingwer fein hacken und in etwas Öl anschwitzen.', 'Finely chop the onion and ginger and soften them in a little oil.'],
      ['Currypulver kurz mitrösten, dann Linsen, Tomaten und Kokosmilch dazugeben.', 'Toast the curry powder briefly, then add lentils, tomatoes and coconut milk.'],
      ['Etwa 20 Minuten köcheln lassen, bis die Linsen weich sind. Mit Salz abschmecken.', 'Simmer for about 20 minutes until the lentils are soft. Season with salt.'],
      ['Währenddessen den Reis nach Packung kochen und zum Curry servieren.', 'Meanwhile cook the rice as the pack says and serve with the curry.'],
    ],
  },
  {
    id: 'demo-chili', de: 'Chili sin Carne', en: 'Chili sin carne', servings: 8, category: 'prep', minutes: 45, emoji: 'pot-of-food', freezable: true,
    ingredients: [['kidneybohnen', 800], ['mais', 300], ['paprika', 400], ['zwiebeln', 300], ['passierte-tomaten', 1000], ['paprikapulver', 10], ['reis', 500]],
    steps: [
      ['Zwiebeln und Paprika würfeln und in einem großen Topf anbraten.', 'Dice the onions and peppers and fry them in a large pot.'],
      ['Gewürze kurz mitrösten, passierte Tomaten, Bohnen und Mais dazugeben.', 'Toast the spices briefly, then add passata, beans and sweetcorn.'],
      ['30 Minuten köcheln lassen und abschmecken.', 'Simmer for 30 minutes and season.'],
      ['In Portionsboxen füllen. Hält 4 Tage im Kühlschrank oder 3 Monate eingefroren.', 'Fill into boxes. Keeps 4 days in the fridge or 3 months frozen.'],
    ],
  },
  {
    id: 'demo-burrito', de: 'Frühstücksburrito', en: 'Breakfast burrito', servings: 2, category: 'fruehstueck', minutes: 15, emoji: 'burrito',
    ingredients: [['weizentortillas', 120], ['eier', 240], ['kidneybohnen', 100], ['gouda', 40], ['paprika', 80]],
    steps: [
      ['Eier verquirlen und in der Pfanne zu Rührei stocken lassen.', 'Whisk the eggs and scramble them in a pan.'],
      ['Tortillas kurz erwärmen, Rührei, Bohnen, Paprika und Käse darauf verteilen.', 'Warm the tortillas and fill them with egg, beans, pepper and cheese.'],
      ['Einrollen und in der Pfanne von beiden Seiten kurz anbraten.', 'Roll them up and toast both sides in the pan.'],
    ],
  },
  {
    id: 'demo-pasta', de: 'Pasta mit Pesto und Tomaten', en: 'Pasta with pesto and tomatoes', servings: 2, category: 'alltag', minutes: 15, emoji: 'spaghetti',
    ingredients: [['spaghetti', 200], ['pesto', 80], ['cherrytomaten', 200], ['parmesan', 30]],
    steps: [
      ['Spaghetti in Salzwasser bissfest kochen.', 'Cook the spaghetti al dente in salted water.'],
      ['Tomaten halbieren, mit Pesto unter die abgegossene Pasta mischen.', 'Halve the tomatoes and toss them with the pesto and the drained pasta.'],
      ['Mit Parmesan servieren.', 'Serve with parmesan.'],
    ],
  },
  {
    id: 'demo-bowl', de: 'Hühner Reis Bowl', en: 'Chicken rice bowl', servings: 4, category: 'prep', minutes: 35, emoji: 'bento-box',
    ingredients: [['huehnerbrust', 600], ['basmatireis', 300], ['brokkoli', 500], ['karotten', 200], ['sojasauce', 40]],
    steps: [
      ['Reis nach Packung kochen.', 'Cook the rice as the pack says.'],
      ['Hühnerbrust in Streifen schneiden und scharf anbraten, mit Sojasauce ablöschen.', 'Cut the chicken into strips, sear it and deglaze with soy sauce.'],
      ['Brokkoli und Karotten 5 Minuten dämpfen.', 'Steam the broccoli and carrots for 5 minutes.'],
      ['Alles auf vier Boxen aufteilen. Hält 3 Tage im Kühlschrank.', 'Split everything into four boxes. Keeps 3 days in the fridge.'],
    ],
  },
  {
    id: 'demo-topfen', de: 'Topfen mit Beeren', en: 'Quark with berries', servings: 1, category: 'snack', minutes: 3, emoji: 'blueberries',
    ingredients: [['magertopfen', 200], ['beeren-tk', 100], ['walnuesse', 15]],
    steps: [['Topfen glatt rühren, Beeren und gehackte Walnüsse darüber geben.', 'Stir the quark smooth and top with berries and chopped walnuts.']],
  },
  {
    id: 'demo-ofengemuese', de: 'Ofengemüse mit Feta', en: 'Roast vegetables with feta', servings: 2, category: 'alltag', minutes: 40, emoji: 'shallow-pan-of-food',
    ingredients: [['kartoffeln', 500], ['zucchini', 250], ['paprika', 200], ['rote-zwiebeln', 100], ['feta', 150], ['olivenoel', 20]],
    steps: [
      ['Ofen auf 200 °C vorheizen.', 'Heat the oven to 200 °C.'],
      ['Gemüse in Stücke schneiden, mit Öl, Salz und Paprikapulver mischen.', 'Cut the vegetables into pieces and mix with oil, salt and paprika.'],
      ['Auf dem Blech 30 Minuten rösten, Feta darüber bröseln und 5 Minuten weiter backen.', 'Roast on a tray for 30 minutes, crumble the feta over and bake 5 more minutes.'],
    ],
  },
]

const ingredients = (list: [string, number][]): Ingredient[] => list.map(([foodId, grams]) => ({ foodId, grams }))

/** Fills the store with the sample household and turns the demo on. */
export function startDemo() {
  const day = today()
  const legacy = new Map(LEGACY_FOODS.map((f) => [f.id, f]))
  // The sample foods under their own ids, so that English names show in English.
  const foods: Food[] = Object.keys(FOOD_NAMES).flatMap((id) => {
    const f = legacy.get(id)
    return f ? [{ ...f, name: L(f.name, FOOD_NAMES[id]), source: 'own' as const }] : []
  })
  const byId = new Map(foods.map((f) => [f.id, f]))
  const recipes: Recipe[] = RECIPES.map((r) => ({
    id: r.id, name: L(r.de, r.en), servings: r.servings, category: r.category, minutes: r.minutes, emoji: r.emoji,
    ingredients: ingredients(r.ingredients), steps: r.steps.map(([de, en]) => L(de, en)), freezable: r.freezable, favorite: r.favorite,
  }))
  const recipe = (id: string) => recipes.find((r) => r.id === id)!

  const plan: PlanEntry[] = []
  const planned: [number, MealSlot, string, number][] = [
    [0, 'fruehstueck', 'demo-overnight-oats', 1], [0, 'abend', 'demo-linsencurry', 2],
    [1, 'mittag', 'demo-bowl', 1], [1, 'abend', 'demo-pasta', 2],
    [2, 'fruehstueck', 'demo-burrito', 2], [2, 'abend', 'demo-chili', 2],
    [3, 'mittag', 'demo-bowl', 1], [3, 'abend', 'demo-ofengemuese', 2],
    [4, 'abend', 'demo-chili', 2], [5, 'fruehstueck', 'demo-burrito', 2], [6, 'abend', 'demo-linsencurry', 2],
  ]
  planned.forEach(([offset, slot, recipeId, portions], i) => plan.push({ id: `demo-plan-${i}`, day: addDays(day, offset), slot, recipeId, portions }))

  const item = (id: string, department: ListItem['department'], de: string, en: string, extra: Partial<ListItem> = {}): ListItem => ({ id: `demo-list-${id}`, name: L(de, en), department, done: false, ...extra })
  const list: ListItem[] = [
    item('kidney', 'konserven', 'Kidneybohnen', 'Kidney beans', { grams: 800, recipe: true }),
    item('mais', 'konserven', 'Mais', 'Sweetcorn', { grams: 300, recipe: true }),
    item('paprika', 'obst-gemuese', 'Paprika', 'Peppers', { grams: 600, recipe: true }),
    item('brokkoli', 'obst-gemuese', 'Brokkoli', 'Broccoli', { grams: 500, recipe: true }),
    item('bananen', 'obst-gemuese', 'Bananen', 'Bananas', { addedBy: PARTNER }),
    item('huhn', 'fleisch-fisch', 'Hühnerbrust', 'Chicken breast', { grams: 600, recipe: true }),
    item('skyr', 'kuehlregal', 'Skyr', 'Skyr', { note: L('2 Becher', '2 tubs') }),
    item('milch', 'kuehlregal', 'Hafermilch', 'Oat milk', { addedBy: PARTNER }),
    item('brot', 'brot', 'Vollkornbrot', 'Wholemeal bread'),
    item('kaffee', 'fruehstueck', 'Kaffee', 'Coffee', { addedBy: PARTNER }),
    item('spuelmittel', 'drogerie', 'Spülmittel', 'Washing-up liquid'),
    item('zwiebeln', 'obst-gemuese', 'Zwiebeln', 'Onions', { done: true, doneAt: new Date().toISOString() }),
  ]

  const meal: Meal = { id: 'demo-meal-muesli', name: L('Müsli mit Banane', 'Muesli with banana'), emoji: 'banana', ingredients: [{ foodId: 'haferflocken', grams: 60 }, { foodId: 'milch', grams: 200 }, { foodId: 'bananen', grams: 120 }] }

  const log: LogEntry[] = []
  const entry = (d: string, slot: MealSlot, recipeId: string, portions: number, i: number) => {
    const r = recipe(recipeId)
    const n = recipePortion(r, byId)
    log.push({ id: `demo-log-${d}-${i}`, personId: DEMO_USER, day: d, slot, source: 'rezept', refId: r.id, name: r.name, amount: portions, kcal: n.kcal * portions, protein: n.protein * portions, carbs: n.carbs * portions, fat: n.fat * portions })
  }
  // Today: breakfast and a snack are logged, lunch and dinner are still open.
  entry(day, 'fruehstueck', 'demo-overnight-oats', 1, 0)
  entry(day, 'snack', 'demo-topfen', 1, 1)
  // The days before: a full diary.
  for (let back = 1; back <= 6; back++) {
    const d = addDays(day, -back)
    entry(d, 'fruehstueck', back % 2 ? 'demo-burrito' : 'demo-overnight-oats', 1, 0)
    entry(d, 'mittag', 'demo-bowl', 1, 1)
    entry(d, 'abend', back % 3 ? 'demo-chili' : 'demo-pasta', 1, 2)
  }

  const app = useApp.getState()
  app.reset()
  app.signedIn(DEMO_USER)
  app.putMany('food', foods)
  app.putMany('recipe', recipes)
  app.putMany('plan', plan)
  app.putMany('list', list)
  app.put('meal', meal)
  app.putMany('log', log)
  app.put('profile', { id: 'me', name: 'Sam', goalKcal: 2100, macros: { protein: 25, carbs: 45, fat: 30 }, body: { heightCm: 172, weightKg: 68, age: 31, sex: 'w', activity: 'mittel', aim: 'halten' } })
  app.put('household', { id: 'settings', store: 'billa' })
  app.put('setting', { id: 'goalShown', value: day })
  useSettings.getState().set({ demo: true, onboarded: true })
}

/** Leaves the demo: the sample data goes, the welcome screen comes back. */
export function stopDemo() {
  useApp.getState().reset()
  useSettings.getState().set({ demo: false, onboarded: false })
}
