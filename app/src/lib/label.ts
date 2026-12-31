import { extractTextFromImage, isSupported } from 'expo-text-extractor'
import type { LabelValues } from '@shared/buddy.ts'
import { parseLabelText } from '@shared/label.ts'
import { useApp } from '@/store'
import { photoUse } from './account'
import { api } from './api'
import { t } from '@/lib/i18n'

export const NO_TABLE = t('Auf dem Foto konnte ich keine Nährwerttabelle lesen. Fotografiere die Tabelle gerade, scharf und ohne Spiegelung, oder trag die Werte selbst ein.')

/**
 * Reads the values per 100 g from a photo of a nutrition table: on the phone (ML Kit on Android,
 * Apple Vision on iOS, nothing leaves the device) or with the model chosen for photos.
 */
export async function readLabelPhoto(shot: { uri: string; base64: string }): Promise<LabelValues> {
  const use = photoUse()
  if (!use) {
    if (!isSupported) throw new Error(t('Dieses Handy kann keinen Text auf Fotos erkennen. Wähl unter Buddy und KI ein Modell für Fotos.'))
    const label = parseLabelText(await extractTextFromImage(shot.uri))
    if (!label) throw new Error(NO_TABLE)
    return label
  }
  if (!useApp.getState().ai?.[use]?.usable) throw new Error(t('Für Fotos ist noch kein Schlüssel gespeichert. Trag ihn unter Buddy und KI ein.'))
  return api<LabelValues>('/api/ai/label', { method: 'POST', body: { use, image: shot.base64 }, timeoutMs: 90_000 })
}
