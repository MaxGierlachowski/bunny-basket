import { router, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { nutrientsOf, recipePortion } from '@shared/nutrition.ts'
import type { Food, LogEntry, MealSlot } from '@shared/types.ts'
import { Emoji } from '@/components/Emoji'
import { FoodRow } from '@/components/FoodRow'
import { Button, Group, ListRow, SearchField, SectionHeader, Segmented, Sheet } from '@/components/ui'
import { recipeEmoji } from '@/data/art'
import type { EmojiName } from '@/data/emoji'
import { useFoodSearch } from '@/lib/foodSearch'
import { SLOTS, slotNames, slotNow } from '@/lib/days'
import { kcal } from '@/lib/format'
import { logMeal, rememberFood } from '@/lib/actions'
import { useFoods, useRecipes, useRows } from '@/store'
import { t } from '@/lib/i18n'

/** Loggen: search products, recipes and Mahlzeiten, or start the scanner, a photo or plain kcal. */
export default function LogSheet() {
  const params = useLocalSearchParams<{ slot?: MealSlot }>()
  const [slot, setSlot] = useState<MealSlot>(params.slot ?? slotNow())
  const [query, setQuery] = useState('')
  const foods = useFoods()
  const recipes = useRecipes()
  const meals = useRows('meal')
  const log = useRows('log')
  const q = query.trim().toLowerCase()
  const [recipesOnly, setRecipesOnly] = useState(false)
  const search = useFoodSearch(recipesOnly ? '' : query)

  const recent = useMemo(() => {
    const seen = new Set<string>()
    return [...log]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .filter((e) => {
        const key = e.refId ?? e.name
        if (seen.has(key) || e.source === 'schaetzung') return false
        seen.add(key)
        return true
      })
      .slice(0, 8)
  }, [log])

  const results = useMemo(() => {
    if (recipesOnly && !q) return { recipes: [...recipes.values()].sort((a, b) => a.name.localeCompare(b.name)), meals: [] }
    if (!q) return null
    return {
      recipes: [...recipes.values()].filter((r) => r.name.toLowerCase().includes(q)).slice(0, 5),
      meals: meals.filter((m) => m.name.toLowerCase().includes(q)).slice(0, 5),
    }
  }, [q, recipesOnly, recipes, meals])

  const openFood = (food: Food) => {
    rememberFood(food)
    router.push({ pathname: '/log/food', params: { id: food.id, slot } })
  }
  const openRecipe = (id: string, kind: 'rezept' | 'mahlzeit') => router.push({ pathname: '/log/recipe', params: { id, kind, slot } })

  const again = (entry: LogEntry) => {
    if (entry.source === 'produkt' && entry.refId) router.push({ pathname: '/log/food', params: { id: entry.refId, slot, grams: String(entry.amount ?? 100) } })
    else if (entry.refId) openRecipe(entry.refId, entry.source === 'mahlzeit' ? 'mahlzeit' : 'rezept')
  }

  const ACTIONS: { emoji: EmojiName; label: string; go: () => void }[] = [
    { emoji: 'package', label: t('Barcode'), go: () => router.push({ pathname: '/scan', params: { mode: 'log', slot } }) },
    { emoji: 'camera-with-flash', label: t('Foto'), go: () => router.push({ pathname: '/estimate', params: { slot } }) },
    { emoji: 'open-book', label: t('Rezept'), go: () => setRecipesOnly(true) },
    { emoji: 'high-voltage', label: t('Nur kcal'), go: () => router.push({ pathname: '/log/quick', params: { slot } }) },
  ]

  return (
    <Sheet>
      <Text accessibilityRole="header" className="pt-3 text-center text-[17px] font-semibold text-ink">
        {t('{slot} loggen', { slot: slotNames[slot] })}
      </Text>
      <Segmented options={SLOTS.map((s) => ({ value: s, label: slotNames[s] }))} value={slot} onChange={setSlot} />
      <SearchField value={query} onChangeText={setQuery} placeholder={t('Produkt, Rezept oder Mahlzeit')} />

      {results ? (
        <>
          {results.recipes.length ? (
            <Group>
              {results.recipes.map((r) => (
                <ListRow key={r.id} left={<Emoji name={recipeEmoji(r)} size={28} />} title={r.name} sub={`${t('Rezept')} · ${t('{kcal} pro Portion', { kcal: kcal(recipePortion(r, foods).kcal) })}`} onPress={() => openRecipe(r.id, 'rezept')} />
              ))}
            </Group>
          ) : null}
          {results.meals.length ? (
            <Group>
              {results.meals.map((m) => (
                <ListRow key={m.id} left={<Emoji name={(m.emoji as EmojiName) ?? 'burrito'} size={28} />} title={m.name} sub={`Mahlzeit · ${kcal(nutrientsOf(m.ingredients, foods).kcal)}`} onPress={() => openRecipe(m.id, 'mahlzeit')} />
              ))}
            </Group>
          ) : null}
          {search.foods.length ? (
            <Group>
              {search.foods.map((f) => (
                <FoodRow key={f.id} food={f} onPress={() => openFood(f)} />
              ))}
            </Group>
          ) : null}
          {search.loading ? <Text className="px-1 text-[13px] text-ink-2">{t('Suche auch Markenprodukte …')}</Text> : null}
          {recipesOnly && !q ? <Button label={t('Zurück')} variant="plain" small onPress={() => setRecipesOnly(false)} /> : null}
          {q ? <Button label={t('Eigenes Produkt anlegen')} variant="soft" small onPress={() => router.push({ pathname: '/food/new', params: { name: query.trim(), mode: 'log', slot } })} /> : null}
        </>
      ) : (
        <>
          <View className="flex-row gap-2">
            {ACTIONS.map((a) => (
              <Pressable key={a.label} onPress={a.go} accessibilityRole="button" className="flex-1 items-center gap-1.5 rounded-card bg-surface py-3 active:opacity-75">
                <Emoji name={a.emoji} size={28} />
                <Text className="text-[13px] font-semibold text-ink">{a.label}</Text>
              </Pressable>
            ))}
          </View>

          <SectionHeader title={t('Eure Mahlzeiten')} action={{ label: t('Neue Mahlzeit'), onPress: () => router.push('/meal/edit') }} />
          {meals.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-3">
              {meals.map((m) => (
                <View key={m.id} className="w-36 gap-1 rounded-card bg-surface p-3">
                  <Emoji name={(m.emoji as EmojiName) ?? 'burrito'} size={36} />
                  <Text className="text-[15px] font-semibold text-ink" numberOfLines={1}>
                    {m.name}
                  </Text>
                  <Text className="text-[13px] text-ink-2">{kcal(nutrientsOf(m.ingredients, foods).kcal)}</Text>
                  <Button
                    label={t('+ Loggen')}
                    variant="soft"
                    small
                    onPress={() => {
                      logMeal(m, foods, 1, slot)
                      router.back()
                    }}
                  />
                </View>
              ))}
            </ScrollView>
          ) : (
            <Text className="px-1 text-[15px] text-ink-2">{t('Speichert euer Frühstück oder eure Lieblingsbowl als Mahlzeit, dann reicht ein Tipp.')}</Text>
          )}

          {recent.length ? (
            <>
              <SectionHeader title={t('Zuletzt gegessen')} />
              <Group>
                {recent.map((e) => (
                  <ListRow key={e.id} title={e.name} sub={e.source === 'produkt' ? `${t('Produkt')} · ${e.amount ?? 100} g` : e.source === 'rezept' ? t('Rezept') : t('Mahlzeit')} value={kcal(e.kcal)} onPress={() => again(e)} />
                ))}
              </Group>
            </>
          ) : null}
        </>
      )}
    </Sheet>
  )
}
