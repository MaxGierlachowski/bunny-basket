import { X } from 'lucide-react-native'
import { useMemo, useState } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'
import { nutrientsOf } from '@shared/nutrition.ts'
import type { Food, Ingredient } from '@shared/types.ts'
import { foodEmoji } from '@/data/art'
import { api } from '@/lib/api'
import { rememberFood } from '@/lib/actions'
import { kcal } from '@/lib/format'
import { slug } from '@shared/catalog.ts'
import { useFoods } from '@/store'
import { useThemeColors } from '@/theme/colors'
import { Emoji } from './Emoji'
import { Button, Group, ListRow, SearchField } from './ui'

/** Ingredients with grams; search the catalogue and Open Food Facts to add more. */
export function IngredientEditor({ value, onChange }: { value: Ingredient[]; onChange: (value: Ingredient[]) => void }) {
  const c = useThemeColors()
  const foods = useFoods()
  const [query, setQuery] = useState('')
  const [online, setOnline] = useState<Food[]>([])
  const [searching, setSearching] = useState(false)
  const q = query.trim().toLowerCase()
  const local = useMemo(() => (q ? [...foods.values()].filter((f) => f.name.toLowerCase().includes(q)).slice(0, 8) : []), [q, foods])

  const add = (food: Food) => {
    rememberFood(food)
    onChange([...value.filter((i) => i.foodId !== food.id), { foodId: food.id, grams: 100 }])
    setQuery('')
    setOnline([])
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

  return (
    <View className="gap-2">
      {value.length ? (
        <Group>
          {value.map((i, n) => {
            const food = foods.get(i.foodId)
            return (
              <View key={i.foodId} className="min-h-[52px] flex-row items-center gap-3 px-4 py-2">
                {food ? <Emoji name={foodEmoji(food)} size={24} /> : null}
                <Text className="flex-1 text-[17px] text-ink" numberOfLines={2}>
                  {food?.name ?? i.foodId}
                </Text>
                <TextInput
                  value={String(i.grams)}
                  onChangeText={(t) => onChange(value.map((x, m) => (m === n ? { ...x, grams: Number(t.replace(/\D/g, '')) || 0 } : x)))}
                  keyboardType="number-pad"
                  accessibilityLabel={`Gramm ${food?.name ?? ''}`}
                  className="w-16 rounded-sm bg-surface-2 px-2 py-1.5 text-right text-[17px] text-ink"
                />
                <Text className="text-[15px] text-ink-2">g</Text>
                <Pressable onPress={() => onChange(value.filter((_, m) => m !== n))} accessibilityLabel="Zutat entfernen" hitSlop={8}>
                  <X size={18} color={c.ink3} />
                </Pressable>
              </View>
            )
          })}
        </Group>
      ) : null}
      <Text className="px-1 text-[13px] text-ink-2">Zusammen {kcal(nutrientsOf(value, foods).kcal)}</Text>
      <SearchField value={query} onChangeText={setQuery} placeholder="Zutat hinzufügen" />
      {q ? (
        <Group>
          {[...local, ...online].map((food) => (
            <ListRow key={food.id} left={<Emoji name={foodEmoji(food)} size={24} />} title={food.name} sub={`${kcal(food.per100.kcal)} pro 100 g`} onPress={() => add(food)} />
          ))}
          <ListRow
            key="own"
            title={`„${query.trim()}“ ohne Nährwerte`}
            sub="Eigene Zutat"
            onPress={() => add({ id: `own-${slug(query)}`, name: query.trim(), department: 'sonstiges', per100: { kcal: 0, protein: 0, carbs: 0, fat: 0 } })}
          />
        </Group>
      ) : null}
      {q.length >= 3 && !online.length ? <Button label="In der Produktdatenbank suchen" variant="soft" small loading={searching} onPress={searchOnline} /> : null}
    </View>
  )
}
