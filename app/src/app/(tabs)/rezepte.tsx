import { router, useLocalSearchParams } from 'expo-router'
import { CookingPot, Heart, Plus } from 'lucide-react-native'
import { useMemo, useState } from 'react'
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native'
import { nutrientsOf, recipePortion } from '@shared/nutrition.ts'
import type { Recipe } from '@shared/types.ts'
import { DiscoverGrid } from '@/components/Discover'
import { DishTile } from '@/components/Dish'
import { QuickBar } from '@/components/QuickBar'
import { Badge, Chip, EmptyState, Group, IconButton, ListRow, Screen, SearchField, Segmented } from '@/components/ui'
import { Emoji } from '@/components/Emoji'
import { kcal } from '@/lib/format'
import { newMenu } from '@/lib/menus'
import { useApp, useFoods, useRows } from '@/store'
import { useThemeColors } from '@/theme/colors'
import { t } from '@/lib/i18n'

type Tab = 'meine' | 'entdecken' | 'prep' | 'mahlzeiten'
type Filter = 'alle' | 'schnell' | 'favoriten' | 'fruehstueck' | 'snack'

const FILTERS: { value: Filter; label: string; test: (r: Recipe) => boolean }[] = [
  { value: 'alle', label: t('Alle'), test: () => true },
  { value: 'schnell', label: t('Unter 30 Min'), test: (r) => !!r.minutes && r.minutes <= 30 },
  { value: 'favoriten', label: t('Favoriten'), test: (r) => !!r.favorite },
  { value: 'fruehstueck', label: t('Frühstück'), test: (r) => r.category === 'fruehstueck' },
  { value: 'snack', label: t('Snacks'), test: (r) => r.category === 'snack' },
]

export default function Recipes() {
  const params = useLocalSearchParams<{ tab?: Tab }>()
  const [tab, setTab] = useState<Tab>(params.tab ?? 'meine')
  // 'Alle' on Heute opens this tab with tab=entdecken, also when the screen is already mounted.
  const [asked, setAsked] = useState(params.tab)
  if (params.tab !== asked) {
    setAsked(params.tab)
    if (params.tab) setTab(params.tab)
  }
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
    <Screen
      subtitle={t('{n} Rezepte · {prep} Prep', { n: all.length, prep: all.filter((r) => r.category === 'prep').length })}
      title={t('Rezepte')}
      trailing={<IconButton icon={Plus} label={t('Neu')} onPress={newMenu} />}
      footer={<QuickBar />}
      sticky={
        <>
          <SearchField value={query} onChangeText={setQuery} placeholder={tab === 'entdecken' ? t('Neue Rezepte suchen') : t('Titel oder Zutat')} />
          <Segmented
            options={[
              { value: 'meine', label: t('Meine') },
              { value: 'entdecken', label: t('Entdecken') },
              { value: 'prep', label: t('Prep') },
              { value: 'mahlzeiten', label: t('Mahlzeiten') },
            ]}
            value={tab}
            onChange={setTab}
          />
        </>
      }
    >
      {tab === 'entdecken' ? (
        <DiscoverGrid query={query} tile={tile} />
      ) : tab === 'mahlzeiten' ? (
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
          <EmptyState pose="eating" title={t('Noch keine Mahlzeiten')} text={t('Mahlzeiten sind feste Zutaten pro Portion, zum Beispiel euer Frühstücksburrito. Ein Tipp und sie sind geloggt.')} action={{ label: t('Mahlzeit anlegen'), onPress: () => router.push('/meal/edit') }} />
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
                <RecipeCard key={r.id} size={tile} recipe={r} kcalPerPortion={recipePortion(r, foods).kcal} />
              ))}
            </View>
          ) : (
            <EmptyState
              pose="chef"
              title={all.length ? t('Nichts gefunden') : t('Noch keine Rezepte')}
              text={t('Stöbere bei Entdecken, importiere ein Rezept aus einem Link oder leg ein eigenes an.')}
              action={{ label: t('Rezepte entdecken'), onPress: () => setTab('entdecken') }}
            />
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
      style={{ width: size }}
      className="gap-1.5 active:opacity-80"
    >
      <View>
        <DishTile recipe={recipe} size={size} />
        <View className="absolute left-2 top-2 flex-row gap-1">{recipe.category === 'prep' ? <Badge label={t('Prep')} tone="prep" icon={CookingPot} /> : null}</View>
        <Pressable
          onPress={() => put('recipe', { ...recipe, favorite: !recipe.favorite })}
          accessibilityRole="button"
          accessibilityLabel={recipe.favorite ? t('Kein Favorit mehr') : t('Als Favorit merken')}
          hitSlop={8}
          className="absolute right-2 top-2 size-8 items-center justify-center rounded-full bg-surface/90 active:opacity-70"
        >
          <Heart size={17} color={recipe.favorite ? c.danger : c.ink2} fill={recipe.favorite ? c.danger : 'transparent'} />
        </Pressable>
      </View>
      <Text className="text-[15px] font-semibold text-ink" numberOfLines={2}>
        {recipe.name}
      </Text>
      <Text className="text-[13px] text-ink-2">{[recipe.minutes && `${recipe.minutes} Min`, kcal(kcalPerPortion)].filter(Boolean).join(' · ')}</Text>
    </Pressable>
  )
}
