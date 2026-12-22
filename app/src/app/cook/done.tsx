import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Text, View } from 'react-native'
import { perPortion } from '@shared/nutrition.ts'
import type { MealSlot } from '@shared/types.ts'
import { Bunny } from '@/components/Bunny'
import { Button, Segmented, Sheet, Stepper } from '@/components/ui'
import { logRecipe } from '@/lib/actions'
import { SLOTS, slotNames, slotNow } from '@/lib/days'
import { kcal, number } from '@/lib/format'
import { useFoods, useRecipes } from '@/store'
import { t } from '@/lib/i18n'

/** After cooking: always offer to log, planned or not. */
export default function CookDone() {
  const { id, portions } = useLocalSearchParams<{ id: string; portions?: string }>()
  const recipe = useRecipes().get(id)
  const foods = useFoods()
  const [mine, setMine] = useState(1)
  const [slot, setSlot] = useState<MealSlot>(slotNow())
  if (!recipe) return null
  const portion = perPortion(recipe.ingredients, recipe.servings, foods)
  const left = Math.max(Number(portions ?? recipe.servings) - 2, 0)
  return (
    <Sheet>
      <View className="items-center gap-2 pt-2">
        <Bunny pose="eating" size={120} />
        <Text className="text-[26px] font-bold text-ink">{t('Mahlzeit!')}</Text>
        <Text className="text-center text-[15px] text-ink-2">
          {recipe.category === 'prep' && left ? `${left} Boxen gehen in den Vorrat. ` : ''}Wie viel hast du gegessen?
        </Text>
      </View>
      <View className="flex-row items-center justify-between rounded-card bg-surface p-3">
        <Text className="text-[17px] text-ink">{kcal(portion.kcal * mine)}</Text>
        <Stepper value={mine} onChange={setMine} step={0.25} min={0.25} max={6} format={(v) => `${number(v, 2)} Port.`} />
      </View>
      <Segmented options={SLOTS.map((s) => ({ value: s, label: slotNames[s] }))} value={slot} onChange={setSlot} />
      <Button
        label={t('Für mich loggen')}
        onPress={() => {
          logRecipe(recipe, foods, mine, slot)
          router.back()
        }}
      />
      <Button label={t('Nicht jetzt')} variant="plain" onPress={router.back} />
    </Sheet>
  )
}
