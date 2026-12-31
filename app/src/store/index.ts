import { useMemo } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { LEGACY_FOODS, STARTER_RECIPE_IDS } from '@shared/catalog.ts'
import { BLS_FOODS } from '@shared/foods.ts'
import type { AiConnections } from '@shared/buddy.ts'
import type { PrefRecord } from '@shared/prefs.ts'
import type { Kind, SyncRecord, SyncResponse } from '@shared/sync.ts'
import type { Food, HouseholdSettings, ListItem, LogEntry, Meal, PlanEntry, Profile, Recipe } from '@shared/types.ts'
import { DEFAULT_HOUSEHOLD, DEFAULT_PROFILE, newId } from '@shared/rules.ts'
import { claimDeviceData } from './settings'
import { storage } from './storage'

type Meta = { updatedAt: string; deleted?: boolean }
type Rows<T> = Record<string, T & Meta>

type Records = {
  food: Rows<Food>
  recipe: Rows<Recipe>
  meal: Rows<Meal>
  plan: Rows<PlanEntry>
  list: Rows<ListItem>
  log: Rows<LogEntry>
  profile: Rows<Profile>
  household: Rows<HouseholdSettings>
  /** Account preferences (store/prefs.ts), one record per preference. */
  setting: Rows<PrefRecord>
}

type Value<K extends Kind> = Records[K] extends Rows<infer T> ? T : never

export type SyncState = { cursor: number; lastSyncedAt: string | null; householdId: string | null }

export type AppState = Records & {
  sync: SyncState
  userId: string | null
  /** The account's AI connections as last seen from the server (lib/account.ts), so the screens know them offline. */
  ai: AiConnections | null
  put: <K extends Kind>(kind: K, value: Value<K>) => void
  putMany: <K extends Kind>(kind: K, values: Value<K>[]) => void
  remove: (kind: Kind, id: string) => void
  applySync: (response: SyncResponse, syncedAt: string) => void
  /** Called after sign in: a different account starts from a clean slate. */
  signedIn: (userId: string) => void
  reset: () => void
}

const empty = (): Records => ({ food: {}, recipe: {}, meal: {}, plan: {}, list: {}, log: {}, profile: {}, household: {}, setting: {} })
const now = () => new Date().toISOString()
const freshSync = (): SyncState => ({ cursor: 0, lastSyncedAt: null, householdId: null })

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      ...empty(),
      sync: freshSync(),
      userId: null,
      ai: null,
      put: (kind, value) => get().putMany(kind, [value]),
      putMany: (kind, values) =>
        set((s) => {
          const rows = { ...s[kind] } as Rows<{ id: string }>
          const updatedAt = now()
          for (const value of values as { id: string }[]) rows[value.id] = { ...value, updatedAt }
          return { [kind]: rows } as Partial<AppState>
        }),
      remove: (kind, id) =>
        set((s) => {
          const row = s[kind][id]
          if (!row) return {}
          return { [kind]: { ...s[kind], [id]: { ...row, deleted: true, updatedAt: now() } } } as Partial<AppState>
        }),
      applySync: ({ cursor, householdId, records }, syncedAt) =>
        set((s) => {
          const next: Partial<Record<Kind, Rows<{ id: string }>>> = {}
          for (const record of records) {
            const rows = (next[record.kind] ??= { ...(s[record.kind] as Rows<{ id: string }>) })
            const mine = rows[record.id]
            if (mine && mine.updatedAt > record.updatedAt) continue
            rows[record.id] = { ...(record.data as { id: string }), id: record.id, updatedAt: record.updatedAt, deleted: record.deleted }
          }
          return { ...(next as Partial<Records>), sync: { cursor, householdId, lastSyncedAt: syncedAt } }
        }),
      signedIn: (userId) => {
        claimDeviceData(userId, get().userId)
        if (get().userId === userId) return
        set({ ...empty(), sync: freshSync(), userId, ai: null })
      },
      reset: () => set({ ...empty(), sync: freshSync(), userId: null, ai: null }),
    }),
    {
      name: 'bunny-basket',
      storage,
      // 2: account preferences sync. Pull everything once, older apps skipped records of that kind.
      version: 2,
      migrate: (state, version) => {
        const old = state as AppState
        return (version < 2 ? { ...old, setting: {}, ai: null, sync: { ...old.sync, cursor: 0 } } : old) as AppState
      },
      partialize: ({ put, putMany, remove, applySync, signedIn, reset, ...data }) => data,
    },
  ),
)

/** Every kind this app understands, also sent with each sync so the server knows. */
export const KINDS: Kind[] = ['food', 'recipe', 'meal', 'plan', 'list', 'log', 'profile', 'household', 'setting']

/** Everything changed locally since the last sync, as sync records. */
export function localChanges(state: AppState): SyncRecord[] {
  const since = state.sync.lastSyncedAt
  return KINDS.flatMap((kind) =>
    Object.values(state[kind] as Rows<{ id: string }>)
      .filter((row) => !since || row.updatedAt > since)
      .map(({ updatedAt, deleted, ...data }) => ({ kind, id: data.id, updatedAt, deleted, data: deleted ? null : data })),
  )
}

/** Rows that are not deleted. */
export const alive = <T,>(rows: Rows<T>) => Object.values(rows).filter((row) => !row.deleted) as (T & Meta)[]

export function useRows<K extends Kind>(kind: K) {
  const rows = useApp((s) => s[kind])
  return useMemo(() => alive(rows as Rows<Value<K>>), [rows])
}

const BASE_FOODS: [string, Food][] = [...LEGACY_FOODS, ...BLS_FOODS].map((f) => [f.id, f])

/** The food database (BLS) plus the household's own and scanned foods. */
export function useFoods() {
  const own = useApp((s) => s.food)
  return useMemo(() => new Map<string, Food>([...BASE_FOODS, ...alive(own).map((f): [string, Food] => [f.id, f])]), [own])
}

/** Only the household's own and scanned foods, searched before the BLS. */
export function useOwnFoods() {
  const own = useApp((s) => s.food)
  return useMemo(() => alive(own) as Food[], [own])
}

export function useRecipes() {
  const rows = useApp((s) => s.recipe)
  return useMemo(() => new Map(alive(rows).map((r) => [r.id, r as Recipe])), [rows])
}

export { DEFAULT_PROFILE }

export function useProfile(): Profile {
  const row = useApp((s) => s.profile.me)
  return row && !row.deleted ? row : DEFAULT_PROFILE
}

export function useHousehold(): HouseholdSettings {
  const row = useApp((s) => s.household.settings)
  return row && !row.deleted ? row : DEFAULT_HOUSEHOLD
}

/** The made up starter recipes of the first version go, unless they are still planned from today on. */
export function removeStarterRecipes(today: string) {
  const state = useApp.getState()
  const planned = new Set(alive(state.plan).filter((p) => p.day >= today).map((p) => p.recipeId))
  for (const id of STARTER_RECIPE_IDS) if (state.recipe[id] && !state.recipe[id].deleted && !planned.has(id)) state.remove('recipe', id)
}

export { newId }
