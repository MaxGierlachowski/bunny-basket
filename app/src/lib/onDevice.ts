import { generateAsync, getAvailabilityAsync, LanguageModelError, prepareAsync, schema } from 'expo-ai'
import type { Estimate } from '@shared/buddy.ts'

const estimateSchema = schema.object({
  name: schema.string({ description: 'Kurzer deutscher Name des Essens.' }),
  grams: schema.number({ minimum: 0, description: 'Portion in Gramm.' }),
  kcal: schema.number({ minimum: 0, description: 'Kilokalorien der ganzen Portion.' }),
  protein: schema.number({ minimum: 0, description: 'Eiweiß in Gramm.' }),
  carbs: schema.number({ minimum: 0, description: 'Kohlenhydrate in Gramm.' }),
  fat: schema.number({ minimum: 0, description: 'Fett in Gramm.' }),
})

/** Thrown with a message the person can read. */
export class OnDeviceError extends Error {}

/** Makes sure the phone's own model (Gemini Nano, Apple Intelligence) is ready; starts the download on Android if needed. */
async function ready() {
  const availability = await getAvailabilityAsync()
  if (availability.status === 'available') return
  if (availability.status === 'unavailable')
    throw new OnDeviceError('Dieses Handy hat kein eigenes KI-Modell (Gemini Nano oder Apple Intelligence). Wähl unter Buddy und KI ein Modell für Fotos.')
  const prepared = await prepareAsync({ allowDownload: true })
  if (prepared.status !== 'available') throw new OnDeviceError('Das KI-Modell des Handys wird gerade geladen. Versuch es in ein paar Minuten nochmal.')
}

/** Estimates a dish on the phone itself: nothing leaves the device. */
export async function estimateOnDevice(input: { uri?: string; text?: string }): Promise<Estimate> {
  await ready()
  try {
    const { value } = await generateAsync(input.text || 'Was ist auf dem Foto und wie viel davon?', {
      instructions: 'Schätze das Essen: kurzer deutscher Name, Portion in Gramm und Nährwerte für die ganze Portion.',
      schema: estimateSchema,
      images: input.uri ? [{ uri: input.uri, label: 'essen' }] : undefined,
    })
    const n = (v: number) => Math.max(0, Math.round(v))
    return { name: value.name || 'Essen', grams: n(value.grams), kcal: n(value.kcal), protein: n(value.protein), carbs: n(value.carbs), fat: n(value.fat) }
  } catch (e) {
    if (!(e instanceof LanguageModelError)) throw e
    if (e.code === 'ERR_UNSUPPORTED_FEATURE')
      throw new OnDeviceError('Das KI-Modell dieses Handys kann keine Fotos ansehen. Beschreib das Essen, oder wähl unter Buddy und KI ein Modell für Fotos.')
    if (e.code === 'ERR_APP_BACKGROUND') throw new OnDeviceError('Die App war im Hintergrund. Versuch es nochmal und bleib kurz in der App.')
    throw new OnDeviceError(`Das KI-Modell des Handys hat nicht geantwortet (${e.code}).`)
  }
}
