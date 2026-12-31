import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Image, Text, View } from 'react-native'
import type { Estimate } from '@shared/buddy.ts'
import type { MealSlot } from '@shared/types.ts'
import { NoKey } from '@/components/NoKey'
import { Badge, Button, Card, Segmented, Sheet, SheetHeader, TextField } from '@/components/ui'
import { logEstimate } from '@/lib/actions'
import { api, errorText } from '@/lib/api'
import { SLOTS, slotNames, slotNow } from '@/lib/days'
import { photoBase64 } from '@/lib/media'
import { estimateOnDevice, OnDeviceError } from '@/lib/onDevice'
import { number } from '@/lib/format'
import { photoUse, refreshAi } from '@/lib/account'
import { useApp } from '@/store'
import { prefs, usePref } from '@/store/prefs'
import { lang, t } from '@/lib/i18n'

/** Foto schätzen: photo or a short description, the person's model estimates, the person checks and logs. */
export default function EstimateSheet() {
  const params = useLocalSearchParams<{ slot?: MealSlot }>()
  const connected = useApp((s) => !!s.ai?.buddy?.usable)
  const vision = usePref('photoMode')
  const [slot, setSlot] = useState<MealSlot>(params.slot ?? slotNow())
  const [photo, setPhoto] = useState<{ uri: string; base64: string } | null>(null)
  const [text, setText] = useState('')
  const [result, setResult] = useState<Estimate | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => void refreshAi().catch(() => undefined), [])

  /** Photos go to the photo model or the phone's own model; a description alone goes to Buddy's model (or the phone's without a key). */
  const run = async (shot = photo) => {
    setError(null)
    const description = text.trim() || undefined
    const use = shot ? photoUse(prefs().photoMode) : useApp.getState().ai?.buddy?.usable ? 'buddy' : null
    const onDevice = !use
    if (use && !useApp.getState().ai?.[use]?.usable) return setError(t('Für Fotos ist noch kein Schlüssel gespeichert. Trag ihn unter Buddy und KI ein.'))
    setBusy(true)
    try {
      setResult(
        onDevice
          ? await estimateOnDevice({ uri: shot?.uri, text: description })
          : await api<Estimate>('/api/ai/estimate', { method: 'POST', body: { use, image: shot?.base64, text: description, lang }, timeoutMs: 90_000 }),
      )
    } catch (e) {
      setError(e instanceof OnDeviceError ? e.message : errorText(e))
    }
    setBusy(false)
  }

  const take = async (source: 'camera' | 'library') => {
    const shot = await photoBase64(source)
    if (!shot) return
    setPhoto(shot)
    run(shot)
  }

  if (!connected && vision !== 'device') return <NoKey what={t('Foto schätzen')} use={photoUse(vision) ?? 'buddy'} />

  return (
    <Sheet>
      <SheetHeader title={t('Foto schätzen')} left={{ label: t('Abbrechen'), onPress: router.back }} />
      {photo ? <Image source={{ uri: photo.uri }} className="h-56 w-full rounded-card" resizeMode="cover" /> : null}
      <View className="flex-row gap-2">
        <Button className="flex-1" small variant="soft" label={t('Foto machen')} onPress={() => take('camera')} />
        <Button className="flex-1" small variant="soft" label={t('Aus Galerie')} onPress={() => take('library')} />
      </View>
      <TextField label={t('Oder beschreiben')} value={text} onChangeText={setText} placeholder={t('z.B. großer Teller Spaghetti Bolognese')} multiline />
      {!result ? <Button label={t('Schätzen')} loading={busy} disabled={!photo && !text.trim()} onPress={() => run()} /> : null}
      {busy && result ? <ActivityIndicator /> : null}
      {error ? <Text className="text-center text-[15px] text-danger">{error}</Text> : null}
      {result ? (
        <>
          <Card className="gap-2">
            <Badge label={t('Geschätzt')} tone="estimate" />
            <Text className="text-[22px] font-bold text-ink">{result.name}</Text>
            <Text className="text-[15px] text-ink-2">{t('etwa {n} g', { n: number(result.grams) })}</Text>
            <View className="flex-row justify-between pt-2">
              {[
                [number(result.kcal), 'kcal'],
                [`${number(result.protein)} g`, t('Eiweiß')],
                [`${number(result.carbs)} g`, t('Kohlenhydr.')],
                [`${number(result.fat)} g`, t('Fett')],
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
            label={t('{kcal} kcal loggen', { kcal: number(result.kcal) })}
            onPress={() => {
              logEstimate(result.name, { kcal: result.kcal, protein: result.protein, carbs: result.carbs, fat: result.fat }, slot)
              router.dismissAll()
            }}
          />
          <Button label={t('Nochmal schätzen')} variant="plain" onPress={() => run()} />
        </>
      ) : null}
    </Sheet>
  )
}
