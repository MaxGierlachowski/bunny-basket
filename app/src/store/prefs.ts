import { DEFAULT_PREFS, isPrefName, PREF_NAMES, prefsFrom, type PrefName, type PrefRecord, type Prefs } from '@shared/prefs.ts'
import { useApp } from './index'
import { useSettings } from './settings'

/**
 * Account preferences: synced records (kind "setting"), so they come back on a new phone and work offline.
 * Only what the person changes is written, one record per preference: a fresh install never sends its defaults.
 * Signing out resets the store, so the next account on this phone starts with the defaults.
 */

/**
 * The account's value, else (until the first sync after the update) the value this phone had in build 8, else the
 * default. So an old phone keeps its settings while offline, and nothing is written just because a default showed.
 */
const pick = <K extends PrefName>(name: K, row: (PrefRecord & { deleted?: boolean }) | undefined, legacy: Partial<Prefs> | undefined): Prefs[K] => {
  if (row && !row.deleted) return prefsFrom([row])[name]
  if (legacy?.[name] !== undefined) return prefsFrom([{ id: name, value: legacy[name] }])[name]
  return DEFAULT_PREFS[name]
}

export function prefs(): Prefs {
  const { setting } = useApp.getState()
  const legacy = useSettings.getState().legacy?.prefs
  return Object.fromEntries(PREF_NAMES.map((name) => [name, pick(name, setting[name], legacy)])) as Prefs
}

export function usePref<K extends PrefName>(name: K): Prefs[K] {
  const row = useApp((s) => s.setting[name])
  const legacy = useSettings((s) => s.legacy?.prefs)
  return pick(name, row, legacy)
}

export const setPref = <K extends PrefName>(name: K, value: Prefs[K]) => useApp.getState().put('setting', { id: name, value })

/**
 * First sync of this version on a phone that had device settings. Runs after a sync, which pulled all records once
 * after the update. Per preference: the account keeps what it has (from another phone, or changed here since the
 * update) and gets each old value it does not have yet.
 */
export function adoptDeviceSettings() {
  const { legacy } = useSettings.getState()
  if (!legacy?.prefs) return
  const app = useApp.getState()
  const missing = (Object.keys(legacy.prefs) as PrefName[]).filter((name) => isPrefName(name) && !app.setting[name])
  if (missing.length) app.putMany('setting', missing.map((id) => ({ id, value: pick(id, undefined, legacy.prefs) })))
  useSettings.getState().set({ legacy: { ...legacy, prefs: undefined } })
}
