import { useEffect } from 'react'
import { AI_USES, type AiConnection, type AiConnectionInput, type AiConnections, type AiUse } from '@shared/buddy.ts'
import { useApp } from '@/store'
import { prefs, usePref } from '@/store/prefs'
import { deleteLocalKey, localKey, useSettings } from '@/store/settings'
import { api, errorText } from './api'
import { dialog } from './dialog'
import { t } from './i18n'

/**
 * The account's AI connections. Keys are stored encrypted with the account on the server; the app only ever sees
 * whether one exists and its last four characters. AI requests carry no key, only which connection to use.
 */

export async function refreshAi() {
  const ai = await api<AiConnections>('/api/ai/connections')
  useApp.setState({ ai })
  return ai
}

export async function saveConnection(use: AiUse, input: AiConnectionInput) {
  const saved = await api<AiConnection>(`/api/ai/connections/${use}`, { method: 'POST', body: input })
  const ai = useApp.getState().ai ?? { available: true, buddy: null, photos: null }
  useApp.setState({ ai: { ...ai, [use]: saved } })
  return saved
}

export async function removeConnection(use: AiUse) {
  await api(`/api/ai/connections/${use}`, { method: 'DELETE' })
  const ai = useApp.getState().ai
  if (ai) useApp.setState({ ai: { ...ai, [use]: null } })
}

export const useConnection = (use: AiUse) => useApp((s) => s.ai?.[use] ?? null)

/** Which connection reads photos, or null when the phone reads them itself. */
export const photoUse = (mode = prefs().photoMode): AiUse | null => (mode === 'device' ? null : mode === 'same' ? 'buddy' : 'photos')

/** Whether photos can be read with the current settings. */
export function useCanReadPhotos() {
  const use = photoUse(usePref('photoMode'))
  return useApp((s) => !use || !!s.ai?.[use]?.usable)
}

/** Keys of an older version still on this phone, waiting for the person to save them with the account. */
export const useLocalKey = (use: AiUse) => useSettings((s) => !!s.legacy?.keys?.[use])

/** Saves the keys still on this phone with the account, then deletes them here. Returns an error text or null. */
export async function uploadLocalKeys() {
  const { legacy } = useSettings.getState()
  try {
    for (const use of AI_USES) {
      const connection = legacy?.keys?.[use]
      const key = connection && (await localKey(use))
      if (!connection || !key) continue
      await saveConnection(use, { provider: connection.provider ?? 'openai', model: connection.model, baseUrl: connection.baseUrl, key })
      await deleteLocalKey(use)
    }
    useSettings.getState().set({ keyUpload: 'yes' })
    return null
  } catch (e) {
    return errorText(e)
  }
}

/** The sign out question. A key that is only on this phone is deleted with it, so it says so. */
export function signOutText() {
  const keys = useSettings.getState().legacy?.keys
  const text = t('Deine Daten bleiben im Konto und kommen beim nächsten Anmelden zurück.')
  if (!keys || !AI_USES.some((use) => keys[use])) return text
  return `${text} ${t('Dein KI-Schlüssel liegt nur auf diesem Handy und wird hier gelöscht. Speichere ihn vorher im Konto, wenn du ihn behalten willst.')}`
}

export const KEY_QUESTION = {
  title: t('Schlüssel im Konto speichern?'),
  body: t(
    'Bisher lag dein KI-Schlüssel nur auf diesem Handy. Neu wird er verschlüsselt mit deinem Konto auf unserem Server gespeichert, damit Buddy auf all deinen Geräten geht. Die App zeigt danach nur noch die letzten vier Zeichen. Technisch könnte der Betreiber des Servers den Schlüssel entschlüsseln. Ohne dein Ja bleibt er nur auf dem Handy und die KI-Funktionen sind aus.',
  ),
}

/** Uploads after a yes, with a confirmation or the reason it did not work. */
export async function uploadWithFeedback() {
  const problem = await uploadLocalKeys()
  if (problem) dialog(t('Hat nicht geklappt'), problem)
  else dialog(t('Gespeichert'), t('Dein Schlüssel ist jetzt verschlüsselt in deinem Konto und von diesem Handy gelöscht.'))
}

/**
 * Asks once whether to save the keys of an older version with the account. A key the account already has for the
 * same use is not needed here any more and is deleted from the phone without asking (nothing is uploaded).
 */
export async function askAboutLocalKeys(ai: AiConnections) {
  const { legacy, keyUpload, owner } = useSettings.getState()
  if (owner !== useApp.getState().userId) return // data of another account, cleared on sign in
  const waiting = AI_USES.filter((use) => legacy?.keys?.[use])
  for (const use of waiting) if (ai[use]?.usable) await deleteLocalKey(use)
  if (keyUpload || !AI_USES.some((use) => useSettings.getState().legacy?.keys?.[use])) return
  dialog(KEY_QUESTION.title, KEY_QUESTION.body, [
    { text: t('Nicht speichern'), style: 'cancel', onPress: () => useSettings.getState().set({ keyUpload: 'no' }) },
    { text: t('Speichern'), onPress: () => void uploadWithFeedback() },
  ])
}

/** While signed in: the AI connections once per start, and the question about keys of an older version. */
export function useAccountAi(active: boolean) {
  useEffect(() => {
    if (!active) return
    const timer = setTimeout(() => void refreshAi().then(askAboutLocalKeys).catch(() => undefined), 1500)
    return () => clearTimeout(timer)
  }, [active])
}
