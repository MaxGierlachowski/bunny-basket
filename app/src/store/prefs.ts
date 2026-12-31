import { DEFAULT_PREFS, prefsFrom, type PrefName, type Prefs } from '@shared/prefs.ts'
import { alive, useApp } from './index'
import { useSettings } from './settings'

/**
 * Account preferences: synced records (kind "setting"), so they come back on a new phone and work offline.
 * Only what the person changes is written, one record per preference: a fresh install never sends its defaults.
 * Signing out resets the store, so the next account on this phone starts with the defaults.
 */

export const prefs = () => prefsFrom(alive(useApp.getState().setting))

export function usePref<K extends PrefName>(name: K): Prefs[K] {
  return useApp((s) => {
    const row = s.setting[name]
    return row && !row.deleted ? prefsFrom([row])[name] : DEFAULT_PREFS[name]
  })
}

export const setPref = <K extends PrefName>(name: K, value: Prefs[K]) => useApp.getState().put('setting', { id: name, value })

/**
 * First sync of this version on a phone that had device settings: they become the account's if it has none yet
 * (another phone may have been first). Runs after a sync, which pulled all records once after the update.
 */
export function adoptDeviceSettings() {
  const { legacy } = useSettings.getState()
  if (!legacy?.prefs) return
  const app = useApp.getState()
  if (!Object.keys(app.setting).length) {
    const values = prefsFrom(Object.entries(legacy.prefs).map(([id, value]) => ({ id, value })))
    app.putMany('setting', (Object.keys(legacy.prefs) as PrefName[]).map((id) => ({ id, value: values[id] })))
  }
  useSettings.getState().set({ legacy: { ...legacy, prefs: undefined } })
}
