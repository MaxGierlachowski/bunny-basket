import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Text, View } from 'react-native'
import { round, scale } from '@shared/nutrition.ts'
import { shortName } from '@shared/foods.ts'
import type { MealSlot } from '@shared/types.ts'
import { LetterTile } from '@/components/FoodRow'
import { Button, Card, Chip, Segmented, Sheet, SheetHeader, Stepper } from '@/components/ui'
import { addToList, logFood } from '@/lib/actions'
import { SLOTS, slotNames, slotNow } from '@/lib/days'
import { foodMeta, number } from '@/lib/format'
import { useFoods } from '@/store'
import { t } from '@/lib/i18n'

const PORTIONS = { g: [30, 50, 100, 150, 200, 250], ml: [100, 150, 200, 250, 330, 500] }

/** Produkt erkannt / Menge wählen: grams, live nutrients, log it (or put it on the list). */
export default function LogFood() {
  const params = useLocalSearchParams<{ id: string; slot?: MealSlot; grams?: string }>()
  const foods = useFoods()
  const scanned = foods.get(params.id)
  // Values corrected by hand (same barcode, own product) count instead of the scanned ones.
  const food = (scanned?.source === 'off' && [...foods.values()].find((f) => f.source === 'own' && f.barcode === scanned.barcode)) || scanned
  const [grams, setGrams] = useState(Number(params.grams) || 100)
  const [slot, setSlot] = useState<MealSlot>(params.slot ?? slotNow())
  if (!food) return null
  const unit = food.unit ?? 'g'
  const n = round(scale(food.per100, grams / 100))
  const done = () => {
    logFood(food, grams, slot)
    router.dismissAll()
  }
  return (
    <Sheet>
      <SheetHeader title={t('Menge')} left={{ label: t('Abbrechen'), onPress: router.back }} right={{ label: t('Loggen'), onPress: done }} />
      <Card className="flex-row items-center gap-4">
        <LetterTile name={shortName(food)} size={48} />
        <View className="flex-1">
          <Text className="text-[20px] font-bold text-ink">{shortName(food)}</Text>
          <Text className="text-[13px] text-ink-2">{foodMeta(food)}</Text>
        </View>
      </Card>
      {food.source !== 'bls' ? (
        <Button label={t('Werte stimmen nicht?')} variant="plain" small onPress={() => router.push({ pathname: '/food/new', params: { from: food.id, mode: 'log', slot } })} />
      ) : null}
      <View className="items-center gap-3">
        <Stepper value={grams} onChange={setGrams} min={1} max={5000} unit={unit} />
        <View className="flex-row flex-wrap justify-center gap-2">
          {PORTIONS[unit].map((g) => (
            <Chip key={g} label={`${g} ${unit}`} selected={g === grams} onPress={() => setGrams(g)} />
          ))}
        </View>
      </View>
      <Card className="flex-row justify-around">
        {[
          [number(n.kcal), 'kcal'],
          [`${n.protein} g`, t('Eiweiß')],
          [`${n.carbs} g`, t('Kohlenhydr.')],
          [`${n.fat} g`, t('Fett')],
        ].map(([value, label]) => (
          <View key={label} className="items-center">
            <Text className="text-[20px] font-bold text-ink">{value}</Text>
            <Text className="text-[12px] text-ink-2">{label}</Text>
          </View>
        ))}
      </Card>
      <Segmented options={SLOTS.map((s) => ({ value: s, label: slotNames[s] }))} value={slot} onChange={setSlot} />
      <Button label={t('{kcal} kcal loggen', { kcal: number(n.kcal) })} onPress={done} />
      <Button
        label={t('Auf die Einkaufsliste')}
        variant="soft"
        onPress={() => {
          addToList([{ foodId: food.id, name: shortName(food), department: food.department }])
          router.dismissAll()
        }}
      />
    </Sheet>
  )
}
