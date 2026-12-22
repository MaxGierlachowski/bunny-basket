import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import type { MealSlot } from '@shared/types.ts'
import { Button, Segmented, Sheet, SheetHeader, TextField } from '@/components/ui'
import { logEstimate } from '@/lib/actions'
import { SLOTS, slotNames, slotNow } from '@/lib/days'
import { t } from '@/lib/i18n'

const num = (text: string) => Number(text.replace(',', '.').replace(/[^\d.]/g, '')) || 0

/** Nur kcal: a quick entry when nothing fits, macros optional. */
export default function QuickLog() {
  const params = useLocalSearchParams<{ slot?: MealSlot }>()
  const [slot, setSlot] = useState<MealSlot>(params.slot ?? slotNow())
  const [name, setName] = useState('')
  const [values, setValues] = useState({ kcal: '', protein: '', carbs: '', fat: '' })
  const set = (key: keyof typeof values) => (text: string) => setValues({ ...values, [key]: text })
  const done = () => {
    logEstimate(name.trim() || t('Schnell eingetragen'), { kcal: num(values.kcal), protein: num(values.protein), carbs: num(values.carbs), fat: num(values.fat) }, slot)
    router.dismissAll()
  }
  return (
    <Sheet>
      <SheetHeader title={t('Nur kcal')} left={{ label: t('Abbrechen'), onPress: router.back }} right={{ label: t('Loggen'), onPress: done, disabled: !num(values.kcal) }} />
      <TextField label={t('Was war es?')} value={name} onChangeText={setName} placeholder={t('z.B. Kuchen bei Oma')} />
      <TextField label={t('Kalorien')} value={values.kcal} onChangeText={set('kcal')} keyboardType="number-pad" placeholder="kcal" autoFocus />
      <View className="flex-row gap-2">
        <TextField className="flex-1" label={t('Eiweiß g')} value={values.protein} onChangeText={set('protein')} keyboardType="decimal-pad" />
        <TextField className="flex-1" label={t('Kohlenh. g')} value={values.carbs} onChangeText={set('carbs')} keyboardType="decimal-pad" />
        <TextField className="flex-1" label={t('Fett g')} value={values.fat} onChangeText={set('fat')} keyboardType="decimal-pad" />
      </View>
      <Segmented options={SLOTS.map((s) => ({ value: s, label: slotNames[s] }))} value={slot} onChange={setSlot} />
      <Button label={t('Loggen')} onPress={done} disabled={!num(values.kcal)} />
    </Sheet>
  )
}
