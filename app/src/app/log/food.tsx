import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Text, View } from 'react-native'
import { round, scale } from '@shared/nutrition.ts'
import type { MealSlot } from '@shared/types.ts'
import { Emoji } from '@/components/Emoji'
import { Button, Card, Chip, Segmented, Sheet, SheetHeader, Stepper } from '@/components/ui'
import { foodEmoji } from '@/data/art'
import { addToList, logFood } from '@/lib/actions'
import { SLOTS, slotNames, slotNow } from '@/lib/days'
import { number } from '@/lib/format'
import { useFoods } from '@/store'

const PORTIONS = [30, 50, 100, 150, 200, 250]

/** Produkt erkannt / Menge wählen: grams, live nutrients, log it (or put it on the list). */
export default function LogFood() {
  const params = useLocalSearchParams<{ id: string; slot?: MealSlot; grams?: string }>()
  const food = useFoods().get(params.id)
  const [grams, setGrams] = useState(Number(params.grams) || 100)
  const [slot, setSlot] = useState<MealSlot>(params.slot ?? slotNow())
  if (!food) return null
  const n = round(scale(food.per100, grams / 100))
  const done = () => {
    logFood(food, grams, slot)
    router.dismissAll()
  }
  return (
    <Sheet>
      <SheetHeader title="Menge" left={{ label: 'Abbrechen', onPress: router.back }} right={{ label: 'Loggen', onPress: done }} />
      <Card className="flex-row items-center gap-4">
        <Emoji name={foodEmoji(food)} size={48} />
        <View className="flex-1">
          <Text className="text-[20px] font-bold text-ink">{food.name}</Text>
          <Text className="text-[13px] text-ink-2">
            {number(food.per100.kcal)} kcal pro 100 g{food.barcode ? ' · Open Food Facts' : ''}
          </Text>
        </View>
      </Card>
      <View className="items-center gap-3">
        <Stepper value={grams} onChange={setGrams} step={10} min={5} max={2000} format={(v) => `${v} g`} />
        <View className="flex-row flex-wrap justify-center gap-2">
          {PORTIONS.map((g) => (
            <Chip key={g} label={`${g} g`} selected={g === grams} onPress={() => setGrams(g)} />
          ))}
        </View>
      </View>
      <Card className="flex-row justify-around">
        {[
          [number(n.kcal), 'kcal'],
          [`${n.protein} g`, 'Eiweiß'],
          [`${n.carbs} g`, 'Kohlenhydr.'],
          [`${n.fat} g`, 'Fett'],
        ].map(([value, label]) => (
          <View key={label} className="items-center">
            <Text className="text-[20px] font-bold text-ink">{value}</Text>
            <Text className="text-[12px] text-ink-2">{label}</Text>
          </View>
        ))}
      </Card>
      <Segmented options={SLOTS.map((s) => ({ value: s, label: slotNames[s] }))} value={slot} onChange={setSlot} />
      <Button label={`${number(n.kcal)} kcal loggen`} onPress={done} />
      <Button
        label="Auf die Einkaufsliste"
        variant="soft"
        onPress={() => {
          addToList([{ foodId: food.id, name: food.name, department: food.department }])
          router.dismissAll()
        }}
      />
    </Sheet>
  )
}
