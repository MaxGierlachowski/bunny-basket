import type { Department, ListItem } from './types.ts'

/**
 * Austrian supermarket presets: typical order from entrance to checkout (Kassa).
 * These are templates from typical layouts, not checked per branch. The app learns the real order from shopping.
 */
export const STORES = {
  billa: { name: 'Billa', route: ['obst-gemuese', 'brot', 'feinkost', 'fleisch-fisch', 'kuehlregal', 'eier', 'trocken', 'konserven', 'backen', 'fruehstueck', 'suesses', 'getraenke', 'drogerie', 'tiefkuehl'] },
  billaPlus: { name: 'Billa Plus', route: ['obst-gemuese', 'brot', 'feinkost', 'fleisch-fisch', 'kuehlregal', 'eier', 'trocken', 'konserven', 'backen', 'fruehstueck', 'suesses', 'drogerie', 'getraenke', 'tiefkuehl'] },
  spar: { name: 'Spar / Eurospar', route: ['obst-gemuese', 'brot', 'feinkost', 'kuehlregal', 'eier', 'fleisch-fisch', 'trocken', 'konserven', 'backen', 'fruehstueck', 'suesses', 'drogerie', 'getraenke', 'tiefkuehl'] },
  interspar: { name: 'Interspar', route: ['obst-gemuese', 'brot', 'feinkost', 'fleisch-fisch', 'kuehlregal', 'eier', 'trocken', 'konserven', 'backen', 'fruehstueck', 'suesses', 'drogerie', 'getraenke', 'tiefkuehl'] },
  hofer: { name: 'Hofer', route: ['obst-gemuese', 'brot', 'kuehlregal', 'feinkost', 'fleisch-fisch', 'eier', 'trocken', 'konserven', 'backen', 'fruehstueck', 'suesses', 'aktion', 'tiefkuehl', 'getraenke', 'drogerie'] },
  lidl: { name: 'Lidl', route: ['obst-gemuese', 'brot', 'kuehlregal', 'feinkost', 'fleisch-fisch', 'eier', 'trocken', 'konserven', 'backen', 'fruehstueck', 'suesses', 'aktion', 'tiefkuehl', 'getraenke', 'drogerie'] },
  penny: { name: 'Penny', route: ['obst-gemuese', 'brot', 'kuehlregal', 'eier', 'fleisch-fisch', 'trocken', 'konserven', 'backen', 'fruehstueck', 'suesses', 'drogerie', 'getraenke', 'tiefkuehl'] },
  mpreis: { name: 'MPreis', route: ['obst-gemuese', 'brot', 'feinkost', 'kuehlregal', 'eier', 'fleisch-fisch', 'trocken', 'konserven', 'backen', 'fruehstueck', 'suesses', 'drogerie', 'getraenke', 'tiefkuehl'] },
  unimarkt: { name: 'Unimarkt / ADEG / Nah und Frisch', route: ['obst-gemuese', 'brot', 'feinkost', 'kuehlregal', 'eier', 'trocken', 'konserven', 'backen', 'fruehstueck', 'suesses', 'drogerie', 'getraenke', 'tiefkuehl'] },
} satisfies Record<string, { name: string; route: Department[] }>

export type StoreId = keyof typeof STORES

/** Open items in route order, departments missing from the route last. Done items keep their place at the end. */
export function sortByRoute(items: ListItem[], route: Department[]): ListItem[] {
  const position = (d: Department) => {
    const i = route.indexOf(d)
    return i === -1 ? route.length : i
  }
  return [...items].sort((a, b) => Number(a.done) - Number(b.done) || position(a.department) - position(b.department))
}

/**
 * After a shopping trip: the order in which departments were ticked off.
 * Suggested as the new route once it repeats, so the list matches the branch the users really shop in.
 */
export function routeFromTrip(tickedInOrder: ListItem[]): Department[] {
  return [...new Set(tickedInOrder.map((item) => item.department))]
}

/** Every department, in the order of the first preset. */
export const DEPARTMENTS: Department[] = [
  'obst-gemuese', 'brot', 'feinkost', 'fleisch-fisch', 'kuehlregal', 'eier', 'trocken', 'konserven', 'backen', 'fruehstueck', 'suesses', 'getraenke', 'drogerie', 'tiefkuehl', 'aktion', 'sonstiges',
]
