import { router, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { nutrientsOf, perPortion } from '@shared/nutrition.ts'
import type { Food, LogEntry, MealSlot } from '@shared/types.ts'
import { Emoji } from '@/components/Emoji'
import { Button, Group, ListRow, SearchField, SectionHeader, Segmented, Sheet } from '@/components/ui'
import { foodEmoji, recipeEmoji } from '@/data/art'
import type { EmojiName } from '@/data/emoji'
import { api } from '@/lib/api'
import { SLOTS, slotNames, slotNow } from '@/lib/days'
import { kcal } from '@/lib/format'
import { logMeal, rememberFood } from '@/lib/actions'
import { useFoods, useRecipes, useRows } from '@/store'

/** Loggen: search products, recipes and Mahlzeiten, or start the scanner, a photo or plain kcal. */
export default function LogSheet() {
  const params = useLocalSearchParams<{ slot?: MealSlot }>()
  const [slot, setSlot] = useState<MealSlot>(params.slot ?? slotNow())
  const [query, setQuery] = useState('')
  const [online, setOnline] = useState<Food[]>([])
  const [searching, setSearching] = useState(false)
  const foods = useFoods()
  const recipes = useRecipes()
  const meals = useRows('meal')
  const log = useRows('log')
  const q = query.trim().toLowerCase()
  const [recipesOnly, setRecipesOnly] = useState(false)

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
    if (recipesOnly && !q) return { recipes: [...recipes.values()].sort((a, b) => a.name.localeCompare(b.name)), meals: [], foods: [] }
    if (!q) return null
    return {
      recipes: [...recipes.values()].filter((r) => r.name.toLowerCase().includes(q)).slice(0, 5),
      meals: meals.filter((m) => m.name.toLowerCase().includes(q)).slice(0, 5),
      foods: [...foods.values()].filter((f) => f.name.toLowerCase().includes(q)).slice(0, 12),
    }
  }, [q, recipesOnly, recipes, meals, foods])

  const openFood = (food: Food) => {
    rememberFood(food)
    router.push({ pathname: '/log/food', params: { id: food.id, slot } })
  }
  const openRecipe = (id: string, kind: 'rezept' | 'mahlzeit') => router.push({ pathname: '/log/recipe', params: { id, kind, slot } })

  const again = (entry: LogEntry) => {
    if (entry.source === 'produkt' && entry.refId) router.push({ pathname: '/log/food', params: { id: entry.refId, slot, grams: String(entry.amount ?? 100) } })
    else if (entry.refId) openRecipe(entry.refId, entry.source === 'mahlzeit' ? 'mahlzeit' : 'rezept')
  }

  const searchOnline = async () => {
    setSearching(true)
    try {
      setOnline(await api<Food[]>(`/api/products/search?q=${encodeURIComponent(q)}`))
    } catch {
      setOnline([])
    } finally {
      setSearching(false)
    }
  }

  const ACTIONS: { emoji: EmojiName; label: string; go: () => void }[] = [
    { emoji: 'package', label: 'Barcode', go: () => router.push({ pathname: '/scan', params: { mode: 'log', slot } }) },
    { emoji: 'camera-with-flash', label: 'Foto', go: () => router.push({ pathname: '/estimate', params: { slot } }) },
    { emoji: 'open-book', label: 'Rezept', go: () => setRecipesOnly(true) },
    { emoji: 'high-voltage', label: 'Nur kcal', go: () => router.push({ pathname: '/log/quick', params: { slot } }) },
  ]

  return (
    <Sheet>
      <Text accessibilityRole="header" className="pt-3 text-center text-[17px] font-semibold text-ink">
        {slotNames[slot]} loggen
      </Text>
      <Segmented options={SLOTS.map((s) => ({ value: s, label: slotNames[s] }))} value={slot} onChange={setSlot} />
      <SearchField value={query} onChangeText={setQuery} placeholder="Produkt, Rezept oder Mahlzeit" />

      {results ? (
        <>
          {results.recipes.length ? (
            <Group>
              {results.recipes.map((r) => (
                <ListRow key={r.id} left={<Emoji name={recipeEmoji(r)} size={28} />} title={r.name} sub={`Rezept · ${kcal(perPortion(r.ingredients, r.servings, foods).kcal)} pro Portion`} onPress={() => openRecipe(r.id, 'rezept')} />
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
          {results.foods.length || online.length ? (
          <Group>
            {[...results.foods, ...online].map((f) => (
              <ListRow key={f.id} left={<Emoji name={foodEmoji(f)} size={28} />} title={f.name} sub={`Produkt · ${kcal(f.per100.kcal)} pro 100 g`} onPress={() => openFood(f)} />
            ))}
          </Group>
          ) : null}
          {recipesOnly && !q ? <Button label="Zurück" variant="plain" small onPress={() => setRecipesOnly(false)} /> : null}
          {q.length >= 3 && !online.length ? <Button label="In der Produktdatenbank suchen" variant="soft" small loading={searching} onPress={searchOnline} /> : null}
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

          <SectionHeader title="Eure Mahlzeiten" action={{ label: 'Neue Mahlzeit', onPress: () => router.push('/meal/edit') }} />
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
                    label="+ Loggen"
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
            <Text className="px-1 text-[15px] text-ink-2">Speichert euer Frühstück oder eure Lieblingsbowl als Mahlzeit, dann reicht ein Tipp.</Text>
          )}

          {recent.length ? (
            <>
              <SectionHeader title="Zuletzt gegessen" />
              <Group>
                {recent.map((e) => (
                  <ListRow key={e.id} title={e.name} sub={e.source === 'produkt' ? `Produkt · ${e.amount ?? 100} g` : e.source === 'rezept' ? 'Rezept' : 'Mahlzeit'} value={kcal(e.kcal)} onPress={() => again(e)} />
                ))}
              </Group>
            </>
          ) : null}
        </>
      )}
    </Sheet>
  )
}
