import * as SecureStore from 'expo-secure-store'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AiSettings, AiUse } from '@shared/buddy.ts'
import { PREF_NAMES, type Prefs } from '@shared/prefs.ts'
import { storage } from './storage'

type Connection = Omit<AiSettings, 'key'>

/**
 * What builds up to 8 kept on this phone. The preferences become the account's after the first sync if the account
 * has none (store/prefs.ts); keys stay in the secure store until the person agrees to save them with the account
 * (lib/account.ts). keys: provider, model and address of each key still on this phone.
 */
export type Legacy = { prefs?: Partial<Prefs>; keys?: Partial<Record<AiUse, Connection>> }

/** Device settings, not synced. Account preferences live in the synced store (store/prefs.ts). */
type Settings = {
  onboarded: boolean
  /** Demo mode: sample data, no account, nothing synced (lib/demo.ts). */
  demo: boolean
  /** Apple Health or Health Connect: a permission of this phone. */
  health: boolean
  legacy?: Legacy
  /** Answer to "save the key from this phone with the account?", asked once. */
  keyUpload?: 'yes' | 'no'
  /** The account legacy and keyUpload belong to (claimDeviceData). */
  owner?: string
  set: (patch: Partial<Omit<Settings, 'set'>>) => void
}

/** Build 8 and older: everything in one object, keys next to it in the secure store. */
function fromVersion0(old: Record<string, any>): Omit<Settings, 'set'> {
  const prefs: Partial<Prefs> = Object.fromEntries(PREF_NAMES.map((name) => [name, name === 'photoMode' ? old.vision?.mode : old[name]]).filter(([, v]) => v !== undefined))
  const connection = ({ provider, model, baseUrl }: Record<string, any>): Connection => ({ provider, model, baseUrl })
  const keys: Legacy['keys'] = {}
  if (old.ai?.connected) keys.buddy = connection(old.ai)
  if (old.vision?.connected) keys.photos = connection(old.vision)
  return { onboarded: !!old.onboarded, demo: !!old.demo, health: !!old.health, legacy: { prefs, keys } }
}

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      onboarded: false,
      demo: false,
      health: false,
      set: (patch) => set(patch),
    }),
    {
      name: 'bunny-basket-settings',
      storage,
      version: 1,
      migrate: (old, version) => (version === 0 ? fromVersion0(old as Record<string, any>) : old) as Settings,
      partialize: ({ set, ...data }) => data,
    },
  ),
)

// Keys of builds up to 8, kept on the phone until they are saved with the account.
const STORE_KEYS: Record<AiUse, string> = { buddy: 'ai-key', photos: 'ai-vision-key' }

export const localKey = (use: AiUse) => SecureStore.getItemAsync(STORE_KEYS[use])

export async function deleteLocalKey(use: AiUse) {
  await SecureStore.deleteItemAsync(STORE_KEYS[use])
  const { legacy } = useSettings.getState()
  if (!legacy?.keys?.[use]) return
  const { [use]: _, ...keys } = legacy.keys
  useSettings.getState().set({ legacy: { ...legacy, keys } })
}

/** Signing out or another account: nothing of the previous account stays on this phone. */
export async function forgetAccountOnDevice() {
  useSettings.getState().set({ legacy: undefined, keyUpload: undefined })
  await Promise.all(Object.values(STORE_KEYS).map((name) => SecureStore.deleteItemAsync(name)))
}

/**
 * Signing in. What builds up to 8 left on this phone belongs to the account that was signed in when the update came
 * (`storeUser`, the user of the synced store) and stays for it. Another account on this phone, even without signing
 * out, gets none of it: no old settings and no question about the previous person's key.
 */
export function claimDeviceData(userId: string, storeUser: string | null) {
  const { owner, legacy, keyUpload } = useSettings.getState()
  if ((owner ?? storeUser) !== userId && (legacy || keyUpload)) void forgetAccountOnDevice()
  useSettings.getState().set({ owner: userId })
}
