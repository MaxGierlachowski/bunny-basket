import * as SecureStore from 'expo-secure-store'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AiSettings } from '@shared/buddy.ts'
import { storage } from './storage'

export type Appearance = 'system' | 'light' | 'dark'
export type BunnyMoments = 'aus' | 'leise' | 'viel'

/** Device settings. Not synced: the AI key stays on this phone (in the secure store). */
type Settings = {
  onboarded: boolean
  appearance: Appearance
  bunnyMoments: BunnyMoments
  nudges: boolean
  /** Local notifications: cook or prep today, shopping, the week on Sunday. */
  reminders: boolean
  health: boolean
  /** Day the "Ziel erreicht" moment was last shown. */
  goalShown: string
  ai: Omit<AiSettings, 'key'> & { connected: boolean }
  set: (patch: Partial<Omit<Settings, 'set'>>) => void
}

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      onboarded: false,
      appearance: 'system',
      bunnyMoments: 'leise',
      nudges: true,
      reminders: true,
      health: false,
      goalShown: '',
      ai: { connected: false },
      set: (patch) => set(patch),
    }),
    { name: 'bunny-basket-settings', storage, partialize: ({ set, ...data }) => data },
  ),
)

const KEY = 'ai-key'

export async function saveAiKey(key: string | null) {
  if (key) await SecureStore.setItemAsync(KEY, key)
  else await SecureStore.deleteItemAsync(KEY)
  useSettings.getState().set({ ai: { ...useSettings.getState().ai, connected: !!key } })
}

/** The person's AI settings with the key, or null when no key is stored. */
export async function aiSettings(): Promise<AiSettings | null> {
  const key = await SecureStore.getItemAsync(KEY)
  if (!key) return null
  const { provider, model, baseUrl } = useSettings.getState().ai
  return { key, provider, model: model || undefined, baseUrl: baseUrl || undefined }
}
