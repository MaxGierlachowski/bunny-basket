import { router } from 'expo-router'
import { CookingPot, Heart, Plus } from 'lucide-react-native'
import { useMemo, useState } from 'react'
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native'
import { nutrientsOf, perPortion } from '@shared/nutrition.ts'
import type { Recipe } from '@shared/types.ts'
import { DishTile } from '@/components/Dish'
import { QuickBar } from '@/components/QuickBar'
import { Badge, Chip, EmptyState, Group, IconButton, ListRow, Screen, SearchField, Segmented } from '@/components/ui'
import { Emoji } from '@/components/Emoji'
import { kcal } from '@/lib/format'
import { newMenu } from '@/lib/menus'
import { useApp, useFoods, useRows } from '@/store'
import { useThemeColors } from '@/theme/colors'

type Tab = 'meine' | 'prep' | 'mahlzeiten'
type Filter = 'alle' | 'schnell' | 'favoriten' | 'fruehstueck' | 'snack'

const FILTERS: { value: Filter; label: string; test: (r: Recipe) => boolean }[] = [
  { value: 'alle', label: 'Alle', test: () => true },
  { value: 'schnell', label: 'Unter 30 Min', test: (r) => !!r.minutes && r.minutes <= 30 },
  { value: 'favoriten', label: 'Favoriten', test: (r) => !!r.favorite },
  { value: 'fruehstueck', label: 'Frühstück', test: (r) => r.category === 'fruehstueck' },
  { value: 'snack', label: 'Snacks', test: (r) => r.category === 'snack' },
]

export default function Recipes() {
  const [tab, setTab] = useState<Tab>('meine')
  const [filter, setFilter] = useState<Filter>('alle')
  const [query, setQuery] = useState('')
  const foods = useFoods()
  const all = useRows('recipe')
  const meals = useRows('meal')
  const q = query.trim().toLowerCase()
  const tile = (useWindowDimensions().width - 32 - 12) / 2

  const recipes = useMemo(() => {
    const test = FILTERS.find((f) => f.value === filter)!.test
    return all
      .filter((r) => (tab === 'prep' ? r.category === 'prep' : true) && test(r))
      .filter((r) => !q || r.name.toLowerCase().includes(q) || r.ingredients.some((i) => foods.get(i.foodId)?.name.toLowerCase().includes(q)))
      .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || a.name.localeCompare(b.name))
  }, [all, tab, filter, q, foods])

  return (
    <Screen subtitle={`${all.length} Rezepte · ${all.filter((r) => r.category === 'prep').length} Prep`} title="Rezepte" trailing={<IconButton icon={Plus} label="Neu" onPress={newMenu} />} footer={<QuickBar />}>
      <SearchField value={query} onChangeText={setQuery} placeholder="Titel oder Zutat" />
      <Segmented
        options={[
          { value: 'meine', label: 'Meine' },
          { value: 'prep', label: 'Prep' },
          { value: 'mahlzeiten', label: 'Mahlzeiten' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'mahlzeiten' ? (
        meals.length ? (
          <Group>
            {meals
              .filter((m) => !q || m.name.toLowerCase().includes(q))
              .map((meal) => (
                <ListRow
                  key={meal.id}
                  left={<Emoji name={(meal.emoji as never) ?? 'burrito'} size={30} />}
                  title={meal.name}
                  sub={`${kcal(nutrientsOf(meal.ingredients, foods).kcal)} · ${meal.ingredients.length} Zutaten`}
                  onPress={() => router.push({ pathname: '/meal/edit', params: { id: meal.id } })}
                />
              ))}
          </Group>
        ) : (
          <EmptyState pose="eating" title="Noch keine Mahlzeiten" text="Mahlzeiten sind feste Zutaten pro Portion, zum Beispiel euer Frühstücksburrito. Ein Tipp und sie sind geloggt." action={{ label: 'Mahlzeit anlegen', onPress: () => router.push('/meal/edit') }} />
        )
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
            {FILTERS.map((f) => (
              <Chip key={f.value} label={f.label} selected={filter === f.value} onPress={() => setFilter(f.value)} />
            ))}
          </ScrollView>
          {recipes.length ? (
            <View className="flex-row flex-wrap justify-between gap-y-4">
              {recipes.map((r) => (
                <RecipeCard key={r.id} size={tile} recipe={r} kcalPerPortion={perPortion(r.ingredients, r.servings, foods).kcal} />
              ))}
            </View>
          ) : (
            <EmptyState pose="chef" title="Nichts gefunden" text="Leg ein eigenes Rezept an oder importiere eins aus einem Link." action={{ label: 'Rezept hinzufügen', onPress: newMenu }} />
          )}
        </>
      )}
    </Screen>
  )
}

function RecipeCard({ recipe, kcalPerPortion, size }: { recipe: Recipe; kcalPerPortion: number; size: number }) {
  const c = useThemeColors()
  const put = useApp((s) => s.put)
  return (
    <Pressable
      onPress={() => router.push(`/recipe/${recipe.id}`)}
      onLongPress={() => put('recipe', { ...recipe, favorite: !recipe.favorite })}
      accessibilityHint="Lange drücken für Favorit"
      style={{ width: size }}
      className="gap-1.5 active:opacity-80"
    >
      <View>
        <DishTile recipe={recipe} size={size} />
        <View className="absolute left-2 top-2 flex-row gap-1">{recipe.category === 'prep' ? <Badge label="Prep" tone="prep" icon={CookingPot} /> : null}</View>
        {recipe.favorite ? (
          <View className="absolute right-2 top-2">
            <Heart size={18} color={c.danger} fill={c.danger} />
          </View>
        ) : null}
      </View>
      <Text className="text-[15px] font-semibold text-ink" numberOfLines={2}>
        {recipe.name}
      </Text>
      <Text className="text-[13px] text-ink-2">{[recipe.minutes && `${recipe.minutes} Min`, kcal(kcalPerPortion)].filter(Boolean).join(' · ')}</Text>
    </Pressable>
  )
}
