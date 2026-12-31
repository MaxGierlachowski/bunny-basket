/**
 * Account preferences: personal, never shared with the household, synced between the person's devices.
 * Each preference is its own sync record (kind "setting", id = the name, data = { id, value }), so a change on one
 * phone only replaces that one value and a fresh install never sends defaults it did not choose.
 * Device things (permissions, Health, demo, analytics consent) and AI keys are not preferences.
 */

export type Appearance = 'system' | 'light' | 'dark'
export type BunnyMoments = 'aus' | 'leise' | 'viel'
/** Who reads photos: the phone itself (text recognition), Buddy's model, or an own model just for photos. */
export type PhotoMode = 'device' | 'same' | 'api'

export type Prefs = {
  appearance: Appearance
  bunnyMoments: BunnyMoments
  /** "Vergessen zu loggen?" hints. */
  nudges: boolean
  /** Local notifications. Each phone still needs its own permission. */
  reminders: boolean
  /** Day the "Ziel erreicht" moment was last shown. */
  goalShown: string
  photoMode: PhotoMode
}

export type PrefName = keyof Prefs
export type PrefRecord = { id: PrefName; value: unknown }

export const DEFAULT_PREFS: Prefs = { appearance: 'system', bunnyMoments: 'leise', nudges: true, reminders: true, goalShown: '', photoMode: 'device' }

const oneOf = (...values: string[]) => (v: unknown) => typeof v === 'string' && values.includes(v)
const VALID: { [K in PrefName]: (v: unknown) => boolean } = {
  appearance: oneOf('system', 'light', 'dark'),
  bunnyMoments: oneOf('aus', 'leise', 'viel'),
  nudges: (v) => typeof v === 'boolean',
  reminders: (v) => typeof v === 'boolean',
  goalShown: (v) => typeof v === 'string' && v.length <= 10,
  photoMode: oneOf('device', 'same', 'api'),
}

export const PREF_NAMES = Object.keys(DEFAULT_PREFS) as PrefName[]

export const isPrefName = (id: string): id is PrefName => (PREF_NAMES as string[]).includes(id)

/** The preferences from stored records. Unknown names and invalid values (a newer app, a broken record) fall back to the default. */
export function prefsFrom(records: { id: string; value?: unknown }[]): Prefs {
  const prefs = { ...DEFAULT_PREFS } as Record<PrefName, unknown>
  for (const { id, value } of records) if (isPrefName(id) && VALID[id](value)) prefs[id] = value
  return prefs as Prefs
}
