import * as SecureStore from 'expo-secure-store'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AiSettings } from '@shared/buddy.ts'
import { storage } from './storage'

export type Appearance = 'system' | 'light' | 'dark'
export type BunnyMoments = 'aus' | 'leise' | 'viel'
/** Who reads photos: the phone itself (text recognition), the chat model, or an own model just for images. */
export type VisionMode = 'device' | 'same' | 'api'
type ModelSettings = Omit<AiSettings, 'key'> & { connected: boolean }

/** Device settings. Not synced: the AI key stays on this phone (in the secure store). */
type Settings = {
  onboarded: boolean
  /** Demo mode: sample data, no account, nothing synced (lib/demo.ts). */
  demo: boolean
  appearance: Appearance
  bunnyMoments: BunnyMoments
  nudges: boolean
  /** Local notifications: cook or prep today, shopping, the week on Sunday. */
  reminders: boolean
  health: boolean
  /** Day the "Ziel erreicht" moment was last shown. */
  goalShown: string
  ai: ModelSettings
  vision: ModelSettings & { mode: VisionMode }
  set: (patch: Partial<Omit<Settings, 'set'>>) => void
}

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      onboarded: false,
      demo: false,
      appearance: 'system',
      bunnyMoments: 'leise',
      nudges: true,
      reminders: true,
      health: false,
      goalShown: '',
      ai: { connected: false },
      vision: { mode: 'device', connected: false },
      set: (patch) => set(patch),
    }),
    { name: 'bunny-basket-settings', storage, partialize: ({ set, ...data }) => data },
  ),
)

const KEY = 'ai-key'
const VISION_KEY = 'ai-vision-key'

export async function saveAiKey(key: string | null) {
  if (key) await SecureStore.setItemAsync(KEY, key)
  else await SecureStore.deleteItemAsync(KEY)
  useSettings.getState().set({ ai: { ...useSettings.getState().ai, connected: !!key } })
}

export async function saveVisionKey(key: string | null) {
  if (key) await SecureStore.setItemAsync(VISION_KEY, key)
  else await SecureStore.deleteItemAsync(VISION_KEY)
  useSettings.getState().set({ vision: { ...useSettings.getState().vision, connected: !!key } })
}

async function withKey(storeKey: string, { provider, model, baseUrl }: Omit<AiSettings, 'key'>): Promise<AiSettings | null> {
  const key = await SecureStore.getItemAsync(storeKey)
  return key ? { key, provider, model: model || undefined, baseUrl: baseUrl || undefined } : null
}

/** The person's AI settings with the key, or null when no key is stored. */
export const aiSettings = () => withKey(KEY, useSettings.getState().ai)

/** The model for photos, or null when the phone reads them itself (or no key is stored). */
export async function visionSettings(): Promise<AiSettings | null> {
  const { vision } = useSettings.getState()
  if (vision.mode === 'device') return null
  return vision.mode === 'same' ? aiSettings() : withKey(VISION_KEY, vision)
}

/** Whether photos can be read at all with the current settings. */
export const useCanReadPhotos = () => useSettings((s) => s.vision.mode === 'device' || (s.vision.mode === 'same' ? s.ai.connected : s.vision.connected))
