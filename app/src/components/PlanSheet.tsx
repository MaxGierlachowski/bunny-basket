import { router } from 'expo-router'
import { Check } from 'lucide-react-native'
import { useMemo, useState } from 'react'
import { ScrollView, Switch, Text, View } from 'react-native'
import { perPortion } from '@shared/nutrition.ts'
import type { MealSlot } from '@shared/types.ts'
import { recipeEmoji } from '@/data/art'
import { planRecipe, planToList } from '@/lib/actions'
import { addDays, relativeDay, shortDay, SLOTS, slotNames, today } from '@/lib/days'
import { kcal } from '@/lib/format'
import { useFoods, useRecipes } from '@/store'
import { useThemeColors } from '@/theme/colors'
import { Emoji } from './Emoji'
import { Button, Chip, Group, ListRow, SearchField, Segmented, Sheet, SheetHeader, Stepper } from './ui'

/** Rezept einplanen: pick a recipe (unless given), a day, a slot and portions. Optionally put the ingredients on the list. */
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

  return (
    <Sheet>
      <SheetHeader title={recipe ? recipe.name : 'Rezept wählen'} left={{ label: 'Abbrechen', onPress: router.back }} right={{ label: 'Einplanen', onPress: save, disabled: !recipe }} />
      {!recipeId ? (
        <>
          <SearchField value={query} onChangeText={setQuery} placeholder="Rezept suchen" />
          <Group>
            {list.slice(0, picked ? 3 : 30).map((r) => (
              <ListRow
                key={r.id}
                left={<Emoji name={recipeEmoji(r)} size={28} />}
                title={r.name}
                sub={`${kcal(perPortion(r.ingredients, r.servings, foods).kcal)} pro Portion`}
                onPress={() => setPicked(r.id)}
                right={picked === r.id ? <Check size={20} color={c.primary} /> : null}
              />
            ))}
          </Group>
        </>
      ) : null}
      {!initialDay ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
          {days.map((d) => (
            <Chip key={d} label={`${relativeDay(d) === 'Heute' || relativeDay(d) === 'Morgen' ? relativeDay(d) : shortDay(d).weekday} ${shortDay(d).date}`} selected={d === day} onPress={() => setDay(d)} />
          ))}
        </ScrollView>
      ) : null}
      {!initialSlot ? <Segmented options={SLOTS.map((s) => ({ value: s, label: slotNames[s] }))} value={slot} onChange={setSlot} /> : null}
      <View className="flex-row items-center justify-between rounded-card bg-surface p-3">
        <Text className="text-[17px] text-ink">Portionen</Text>
        <Stepper value={portions} onChange={setPortions} min={1} max={20} />
      </View>
      <View className="flex-row items-center justify-between rounded-card bg-surface p-3">
        <Text className="flex-1 text-[17px] text-ink">Zutaten auf die Liste</Text>
        <Switch value={toList} onValueChange={setToList} trackColor={{ true: c.primary }} />
      </View>
      <Button label={recipe ? `${relativeDay(day)}, ${slotNames[slot]} einplanen` : 'Erst ein Rezept wählen'} onPress={save} disabled={!recipe} />
    </Sheet>
  )
}
