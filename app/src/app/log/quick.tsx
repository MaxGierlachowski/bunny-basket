import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import type { MealSlot } from '@shared/types.ts'
import { Button, Segmented, Sheet, SheetHeader, TextField } from '@/components/ui'
import { logEstimate } from '@/lib/actions'
import { SLOTS, slotNames, slotNow } from '@/lib/days'

const num = (text: string) => Number(text.replace(',', '.').replace(/[^\d.]/g, '')) || 0

/** Nur kcal: a quick entry when nothing fits, macros optional. */
export default function QuickLog() {
  const params = useLocalSearchParams<{ slot?: MealSlot }>()
  const [slot, setSlot] = useState<MealSlot>(params.slot ?? slotNow())
  const [name, setName] = useState('')
  const [values, setValues] = useState({ kcal: '', protein: '', carbs: '', fat: '' })
  const set = (key: keyof typeof values) => (text: string) => setValues({ ...values, [key]: text })
  const done = () => {
    logEstimate(name.trim() || 'Schnell eingetragen', { kcal: num(values.kcal), protein: num(values.protein), carbs: num(values.carbs), fat: num(values.fat) }, slot)
    router.dismissAll()
  }
  return (
    <Sheet>
      <SheetHeader title="Nur kcal" left={{ label: 'Abbrechen', onPress: router.back }} right={{ label: 'Loggen', onPress: done, disabled: !num(values.kcal) }} />
      <TextField label="Was war es?" value={name} onChangeText={setName} placeholder="z.B. Kuchen bei Oma" />
      <TextField label="Kalorien" value={values.kcal} onChangeText={set('kcal')} keyboardType="number-pad" placeholder="kcal" autoFocus />
      <View className="flex-row gap-2">
        <TextField className="flex-1" label="Eiweiß g" value={values.protein} onChangeText={set('protein')} keyboardType="decimal-pad" />
        <TextField className="flex-1" label="Kohlenh. g" value={values.carbs} onChangeText={set('carbs')} keyboardType="decimal-pad" />
        <TextField className="flex-1" label="Fett g" value={values.fat} onChangeText={set('fat')} keyboardType="decimal-pad" />
      </View>
      <Segmented options={SLOTS.map((s) => ({ value: s, label: slotNames[s] }))} value={slot} onChange={setSlot} />
      <Button label="Loggen" onPress={done} disabled={!num(values.kcal)} />
    </Sheet>
  )
}
