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
}

/** A "Mahlzeit": a saved set of ingredients for one portion, e.g. a breakfast burrito. */
export type Meal = { id: string; name: string; ingredients: Ingredient[] }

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
}

export type PlanEntry = { id: string; day: string; slot: MealSlot; recipeId: string; portions: number }

export type ListItem = { id: string; name: string; grams?: number; department: Department; done: boolean }
