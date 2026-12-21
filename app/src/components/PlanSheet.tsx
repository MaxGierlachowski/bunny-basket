import { router } from 'expo-router'
import { X } from 'lucide-react-native'
import { useMemo, useState } from 'react'
import { ScrollView, Switch, Text, View } from 'react-native'
import { recipePortion } from '@shared/nutrition.ts'
import type { MealSlot } from '@shared/types.ts'
import { planRecipe, planToList } from '@/lib/actions'
import { addDays, relativeDay, shortDay, SLOTS, slotNames, today } from '@/lib/days'
import { kcal } from '@/lib/format'
import { useFoods, useRecipes } from '@/store'
import { useThemeColors } from '@/theme/colors'
import { DishTile } from './Dish'
import { Button, Card, Chip, EmptyState, Group, IconButton, ListRow, SearchField, Segmented, Sheet, Stepper } from './ui'
import { t } from '@/lib/i18n'

/**
 * Rezept einplanen: first the recipe (unless given), then day, slot and portions. The chosen recipe sits on top
 * as a card, the list closes; one button at the bottom plans it.
 */
export function PlanSheet({ recipeId, day: initialDay, slot: initialSlot }: { recipeId?: string; day?: string; slot?: MealSlot }) {
  const c = useThemeColors()
  const foods = useFoods()
  const recipes = useRecipes()
  const [picked, setPicked] = useState(recipeId)
  const [day, setDay] = useState(initialDay ?? today())
  const [slot, setSlot] = useState<MealSlot>(initialSlot ?? 'abend')
  const [portions, setPortions] = useState(2)
  const [toList, setToList] = useState(true)
  const [query, setQuery] = useState('')
  const recipe = picked ? recipes.get(picked) : undefined
  const days = Array.from({ length: 10 }, (_, i) => addDays(today(), i))

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return [...recipes.values()].filter((r) => !q || r.name.toLowerCase().includes(q)).sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || a.name.localeCompare(b.name))
  }, [recipes, query])

  const save = () => {
    if (!recipe) return
    planRecipe(recipe.id, day, slot, portions)
    if (toList) planToList([{ id: '', day, slot, recipeId: recipe.id, portions }], recipes, foods)
    router.back()
  }

  const when = initialDay && initialSlot ? `${relativeDay(initialDay)}, ${slotNames[initialSlot]}` : undefined

  return (
    <Sheet>
      <View className="flex-row items-start gap-3 pt-3">
        <View className="flex-1">
          {when ? <Text className="text-[13px] font-semibold uppercase tracking-wide text-ink-2">{when}</Text> : null}
          <Text accessibilityRole="header" className="text-[22px] font-bold text-ink">
            {recipe ? t('Einplanen') : t('Was gibt es?')}
          </Text>
        </View>
        <IconButton icon={X} label={t('Schließen')} onPress={router.back} />
      </View>

      {recipe ? (
        <Card className="flex-row items-center gap-3 p-3">
          <DishTile recipe={recipe} size={56} />
          <View className="flex-1">
            <Text className="text-[17px] font-semibold text-ink">{recipe.name}</Text>
            <Text className="text-[13px] text-ink-2">{t('{kcal} pro Portion', { kcal: kcal(recipePortion(recipe, foods).kcal) })}</Text>
          </View>
          {!recipeId ? <Button label={t('Ändern')} small variant="soft" onPress={() => setPicked(undefined)} /> : null}
        </Card>
      ) : recipes.size ? (
        <>
          <SearchField value={query} onChangeText={setQuery} placeholder={t('Rezept suchen')} />
          <Group>
            {list.slice(0, 40).map((r) => (
              <ListRow key={r.id} left={<DishTile recipe={r} size={40} />} title={r.name} sub={t('{kcal} pro Portion', { kcal: kcal(recipePortion(r, foods).kcal) })} onPress={() => setPicked(r.id)} />
            ))}
          </Group>
        </>
      ) : (
        <EmptyState
          pose="chef"
          title={t('Noch keine Rezepte')}
          text={t('Hol dir welche bei Entdecken oder leg ein eigenes an.')}
          action={{ label: t('Rezepte entdecken'), onPress: () => router.dismissTo({ pathname: '/rezepte', params: { tab: 'entdecken' } }) }}
        />
      )}

      {recipe ? (
        <>
          {!initialDay ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
              {days.map((d) => (
                <Chip key={d} label={`${relativeDay(d) === t('Heute') || relativeDay(d) === t('Morgen') ? relativeDay(d) : shortDay(d).weekday} ${shortDay(d).date}`} selected={d === day} onPress={() => setDay(d)} />
              ))}
            </ScrollView>
          ) : null}
          {!initialSlot ? <Segmented options={SLOTS.map((s) => ({ value: s, label: slotNames[s] }))} value={slot} onChange={setSlot} /> : null}
          <View className="flex-row items-center justify-between rounded-card bg-surface p-3">
            <Text className="text-[17px] text-ink">{t('Portionen')}</Text>
            <Stepper value={portions} onChange={setPortions} min={1} max={20} />
          </View>
          <View className="flex-row items-center justify-between rounded-card bg-surface p-3">
            <Text className="flex-1 text-[17px] text-ink">{t('Zutaten auf die Liste')}</Text>
            <Switch value={toList} onValueChange={setToList} trackColor={{ true: c.primary }} />
          </View>
          <Button label={`${relativeDay(day)}, ${slotNames[slot]} einplanen`} onPress={save} />
        </>
      ) : null}
    </Sheet>
  )
}
