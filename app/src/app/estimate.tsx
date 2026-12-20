import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { ActivityIndicator, Image, Text, View } from 'react-native'
import type { Estimate } from '@shared/buddy.ts'
import type { MealSlot } from '@shared/types.ts'
import { NoKey } from '@/components/NoKey'
import { Badge, Button, Card, Segmented, Sheet, SheetHeader, TextField } from '@/components/ui'
import { logEstimate } from '@/lib/actions'
import { api, errorText } from '@/lib/api'
import { SLOTS, slotNames, slotNow } from '@/lib/days'
import { photoBase64 } from '@/lib/media'
import { number } from '@/lib/format'
import { aiSettings, useSettings, visionSettings } from '@/store/settings'

/** Foto schätzen: photo or a short description, the person's model estimates, the person checks and logs. */
export default function EstimateSheet() {
  const params = useLocalSearchParams<{ slot?: MealSlot }>()
  const connected = useSettings((s) => s.ai.connected)
  const [slot, setSlot] = useState<MealSlot>(params.slot ?? slotNow())
  const [photo, setPhoto] = useState<{ uri: string; base64: string } | null>(null)
  const [text, setText] = useState('')
  const [result, setResult] = useState<Estimate | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = async (image = photo?.base64) => {
    setError(null)
    const ai = image ? await visionSettings() : await aiSettings()
    if (!ai)
      return setError(
        image && useSettings.getState().vision.mode === 'device'
          ? 'Gerichte auf Fotos kann das Handy noch nicht selbst schätzen. Wähl unter Buddy und KI ein Modell für Fotos, oder beschreib das Essen.'
          : 'Für Fotos ist noch kein Schlüssel gespeichert. Trag ihn unter Buddy und KI ein.',
      )
    setBusy(true)
    try {
      setResult(await api<Estimate>('/api/ai/estimate', { method: 'POST', body: { ai, image, text: text.trim() || undefined }, timeoutMs: 90_000 }))
    } catch (e) {
      setError(errorText(e))
    }
    setBusy(false)
  }

  const take = async (source: 'camera' | 'library') => {
    const shot = await photoBase64(source)
    if (!shot) return
    setPhoto(shot)
    run(shot.base64)
  }

  if (!connected) return <NoKey what="Foto schätzen" />

  return (
    <Sheet>
      <SheetHeader title="Foto schätzen" left={{ label: 'Abbrechen', onPress: router.back }} />
      {photo ? <Image source={{ uri: photo.uri }} className="h-56 w-full rounded-card" resizeMode="cover" /> : null}
      <View className="flex-row gap-2">
        <Button className="flex-1" small variant="soft" label="Foto machen" onPress={() => take('camera')} />
        <Button className="flex-1" small variant="soft" label="Aus Galerie" onPress={() => take('library')} />
      </View>
      <TextField label="Oder beschreiben" value={text} onChangeText={setText} placeholder="z.B. großer Teller Spaghetti Bolognese" multiline />
      {!result ? <Button label="Schätzen" loading={busy} disabled={!photo && !text.trim()} onPress={() => run()} /> : null}
      {busy && result ? <ActivityIndicator /> : null}
      {error ? <Text className="text-center text-[15px] text-danger">{error}</Text> : null}
      {result ? (
        <>
          <Card className="gap-2">
            <Badge label="Geschätzt" tone="estimate" />
            <Text className="text-[22px] font-bold text-ink">{result.name}</Text>
            <Text className="text-[15px] text-ink-2">etwa {number(result.grams)} g</Text>
            <View className="flex-row justify-between pt-2">
              {[
                [number(result.kcal), 'kcal'],
                [`${number(result.protein)} g`, 'Eiweiß'],
                [`${number(result.carbs)} g`, 'Kohlenhydr.'],
                [`${number(result.fat)} g`, 'Fett'],
              ].map(([value, label]) => (
                <View key={label} className="items-center">
                  <Text className="text-[20px] font-bold text-ink">{value}</Text>
                  <Text className="text-[12px] text-ink-2">{label}</Text>
                </View>
              ))}
            </View>
          </Card>
          <Segmented options={SLOTS.map((s) => ({ value: s, label: slotNames[s] }))} value={slot} onChange={setSlot} />
          <Button
            label={`${number(result.kcal)} kcal loggen`}
            onPress={() => {
              logEstimate(result.name, { kcal: result.kcal, protein: result.protein, carbs: result.carbs, fat: result.fat }, slot)
              router.dismissAll()
            }}
          />
          <Button label="Nochmal schätzen" variant="plain" onPress={() => run()} />
        </>
      ) : null}
    </Sheet>
  )
}
