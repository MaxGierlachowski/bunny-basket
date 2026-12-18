/** Domain types shared by app and server. Nutrients are always per the stated amount. */

export type Nutrients = { kcal: number; protein: number; carbs: number; fat: number }

export type Department =
  | 'obst-gemuese' | 'brot' | 'feinkost' | 'fleisch-fisch' | 'kuehlregal' | 'eier' | 'trocken'
  | 'konserven' | 'backen' | 'fruehstueck' | 'suesses' | 'getraenke' | 'tiefkuehl' | 'drogerie' | 'aktion' | 'sonstiges'

/** A product or basic food, nutrients per 100 g (or 100 ml). */
export type Food = { id: string; name: string; per100: Nutrients; department: Department; barcode?: string; brand?: string }

export type Ingredient = { foodId: string; grams: number }

export type RecipeCategory = 'alltag' | 'prep' | 'fruehstueck' | 'snack'

export type Recipe = {
  id: string
  name: string
  servings: number
  category: RecipeCategory
  ingredients: Ingredient[]
  steps: string[]
  minutes?: number
  /** Meal prep: keeps in the freezer. */
  freezable?: boolean
  image?: string
  source?: string
  favorite?: boolean
  emoji?: string
  /** Last time someone tapped "Fertig gekocht". */
  cookedAt?: string
}

/** A "Mahlzeit": a saved set of ingredients for one portion, e.g. a breakfast burrito. */
export type Meal = { id: string; name: string; ingredients: Ingredient[]; emoji?: string }

export type MealSlot = 'fruehstueck' | 'mittag' | 'abend' | 'snack'

export type LogSource = 'produkt' | 'rezept' | 'mahlzeit' | 'schaetzung'

export type LogEntry = Nutrients & {
  id: string
  personId: string
  day: string // YYYY-MM-DD
  slot: MealSlot
  source: LogSource
  refId?: string
  name: string
  /** Amount eaten: grams for products, portions for recipes and Mahlzeiten. */
  amount?: number
}

export type PlanEntry = { id: string; day: string; slot: MealSlot; recipeId: string; portions: number }

export type ListItem = {
  id: string
  name: string
  grams?: number
  /** Free text like "2 Becher" or "Bio". */
  note?: string
  department: Department
  done: boolean
  /** When it went into the cart, to learn the route of the store. */
  doneAt?: string
  addedBy?: string
  /** Came from a planned recipe. */
  recipe?: boolean
}

export type Macros = { protein: number; carbs: number; fat: number }

export type Activity = 'wenig' | 'leicht' | 'mittel' | 'sehr'
export type Aim = 'abnehmen' | 'halten' | 'zunehmen'

/** Personal settings, synced but never shared with the household. */
export type Profile = {
  id: 'me'
  name: string
  goalKcal: number
  /** Share of kcal in percent. */
  macros: Macros
  body?: { heightCm: number; weightKg: number; age: number; sex: 'w' | 'm'; activity: Activity; aim: Aim }
}

/** Household wide settings. */
export type HouseholdSettings = { id: 'settings'; store: string; route?: Department[] }
