import { extractTextFromImage, isSupported } from 'expo-text-extractor'
import type { LabelValues } from '@shared/buddy.ts'
import { parseLabelText } from '@shared/label.ts'
import { useSettings, visionSettings } from '@/store/settings'
import { api } from './api'
import { t } from '@/lib/i18n'

export const NO_TABLE = t('Auf dem Foto konnte ich keine Nährwerttabelle lesen. Fotografiere die Tabelle gerade, scharf und ohne Spiegelung, oder trag die Werte selbst ein.')

/**
 * Reads the values per 100 g from a photo of a nutrition table: on the phone (ML Kit on Android,
 * Apple Vision on iOS, nothing leaves the device) or with the model chosen for photos.
 */
export async function readLabelPhoto(shot: { uri: string; base64: string }): Promise<LabelValues> {
  if (useSettings.getState().vision.mode === 'device') {
    if (!isSupported) throw new Error(t('Dieses Handy kann keinen Text auf Fotos erkennen. Wähl unter Buddy und KI ein Modell für Fotos.'))
    const label = parseLabelText(await extractTextFromImage(shot.uri))
    if (!label) throw new Error(NO_TABLE)
    return label
  }
  const ai = await visionSettings()
  if (!ai) throw new Error(t('Für Fotos ist noch kein Schlüssel gespeichert. Trag ihn unter Buddy und KI ein.'))
  return api<LabelValues>('/api/ai/label', { method: 'POST', body: { ai, image: shot.base64 }, timeoutMs: 90_000 })
}
