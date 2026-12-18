import { create } from 'zustand'
import { STORES, type StoreId } from '@shared/aisles.ts'
import { mergeIntoList, planToList } from '@shared/shopping.ts'
import type { Food, ListItem, LogEntry, PlanEntry, Recipe } from '@shared/types.ts'
import { seedFoods, seedList, seedPlan, seedRecipes } from '@/data/seed'

type State = {
  foods: Map<string, Food>
  recipes: Map<string, Recipe>
  plan: PlanEntry[]
  list: ListItem[]
  log: LogEntry[]
  store: StoreId
  setStore: (store: StoreId) => void
  toggleItem: (id: string) => void
  planToList: () => void
  addLog: (entry: LogEntry) => void
}

const byId = <T extends { id: string }>(items: T[]) => new Map(items.map((i) => [i.id, i]))

/** App state. Local only for now; sync with the household arrives with the server API. */
export const useApp = create<State>((set) => ({
  foods: byId(seedFoods),
  recipes: byId(seedRecipes),
  plan: seedPlan,
  list: seedList,
  log: [],
  store: 'billa',
  setStore: (store) => set({ store }),
  toggleItem: (id) => set((s) => ({ list: s.list.map((i) => (i.id === id ? { ...i, done: !i.done } : i)) })),
  planToList: () => set((s) => ({ list: mergeIntoList(s.list, planToList(s.plan, s.recipes, s.foods)) })),
  addLog: (entry) => set((s) => ({ log: [...s.log, entry] })),
}))

export const storeRoute = (store: StoreId) => STORES[store].route
