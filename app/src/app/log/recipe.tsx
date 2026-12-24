import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Text, View } from 'react-native'
import { nutrientsOf, perPortion, round, scale } from '@shared/nutrition.ts'
import type { MealSlot } from '@shared/types.ts'
import { Button, Card, Group, ListRow, Segmented, Sheet, SheetHeader, Stepper } from '@/components/ui'
import { logMeal, logRecipe } from '@/lib/actions'
import { SLOTS, slotNames, slotNow } from '@/lib/days'
import { grams, number } from '@/lib/format'
import { useApp, useFoods, useRecipes } from '@/store'
import { t } from '@/lib/i18n'

/** Mahlzeit or recipe loggen: portions (for me), slot, and what is in it. */
export default function LogRecipe() {
  const params = useLocalSearchParams<{ id: string; kind: 'rezept' | 'mahlzeit'; slot?: MealSlot }>()
  const foods = useFoods()
  const recipe = useRecipes().get(params.id)
  const meal = useApp((s) => s.meal[params.id])
  const [portions, setPortions] = useState(1)
  const [slot, setSlot] = useState<MealSlot>(params.slot ?? slotNow())
  const item = params.kind === 'mahlzeit' ? meal : recipe
  if (!item) return null
  const one = recipe && params.kind === 'rezept' ? perPortion(recipe.ingredients, recipe.servings, foods) : nutrientsOf(item.ingredients, foods)
  const n = round(scale(one, portions))
  const per = recipe && params.kind === 'rezept' ? 1 / recipe.servings : 1

  const done = () => {
    if (params.kind === 'mahlzeit' && meal) logMeal(meal, foods, portions, slot)
    else if (recipe) logRecipe(recipe, foods, portions, slot)
    router.dismissAll()
  }

  return (
    <Sheet>
      <SheetHeader title={item.name} left={{ label: t('Abbrechen'), onPress: router.back }} right={{ label: t('Loggen'), onPress: done }} />
      <View className="flex-row items-center justify-between rounded-card bg-surface p-3">
        <Text className="text-[17px] text-ink">{t('Deine Portion')}</Text>
        <Stepper value={portions} onChange={setPortions} step={0.25} min={0.25} max={6} format={(v) => number(v, 2)} />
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
      <Group>
        {item.ingredients.map((i) => (
          <ListRow key={i.foodId} title={foods.get(i.foodId)?.name ?? i.foodId} value={grams(Math.round(i.grams * per * portions)) || t('Menge offen')} />
        ))}
      </Group>
      <Button label={t('{kcal} kcal loggen', { kcal: number(n.kcal) })} onPress={done} />
    </Sheet>
  )
}
