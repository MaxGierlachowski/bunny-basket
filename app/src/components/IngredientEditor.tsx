import { router } from 'expo-router'
import { ScanBarcode, X } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'
import { shortName } from '@shared/foods.ts'
import { nutrientsOf } from '@shared/nutrition.ts'
import type { Food, Ingredient } from '@shared/types.ts'
import { rememberFood } from '@/lib/actions'
import { useFoodSearch } from '@/lib/foodSearch'
import { kcal } from '@/lib/format'
import { waitForFood } from '@/lib/pick'
import { useFoods } from '@/store'
import { useThemeColors } from '@/theme/colors'
import { FoodRow, LetterTile } from './FoodRow'
import { Group, IconButton, ListRow, SearchField } from './ui'
import { t } from '@/lib/i18n'

/** Ingredients with grams; live search over own products, the BLS and Open Food Facts, or scan a barcode. */
export function IngredientEditor({ value, onChange }: { value: Ingredient[]; onChange: (value: Ingredient[]) => void }) {
  const c = useThemeColors()
  const foods = useFoods()
  const [query, setQuery] = useState('')
  const q = query.trim()
  const search = useFoodSearch(query, 8)

  const add = (food: Food) => {
    rememberFood(food)
    onChange([...value.filter((i) => i.foodId !== food.id), { foodId: food.id, grams: 100 }])
    setQuery('')
  }

  const scan = () => {
    waitForFood().then((food) => food && add(food))
    router.push({ pathname: '/scan', params: { mode: 'pick' } })
  }

  const create = () => {
    waitForFood().then((food) => food && add(food))
    router.push({ pathname: '/food/new', params: { name: q, mode: 'pick' } })
  }

  return (
    <View className="gap-2">
      {value.length ? (
        <Group>
          {value.map((i, n) => {
            const food = foods.get(i.foodId)
            return (
              <View key={`${i.foodId}-${n}`} className="min-h-[52px] flex-row items-center gap-3 px-4 py-2">
                <LetterTile name={food ? shortName(food) : '?'} size={32} />
                <View className="flex-1">
                  <Text className="text-[17px] text-ink" numberOfLines={2}>
                    {food ? shortName(food) : i.foodId}
                  </Text>
                  {i.text ? (
                    <Text className="text-[13px] text-ink-2" numberOfLines={1}>
                      {i.text}
                    </Text>
                  ) : null}
                </View>
                <TextInput
                  value={i.grams ? String(i.grams) : ''}
                  placeholder="?"
                  placeholderTextColor={c.accent}
                  onChangeText={(t) => onChange(value.map((x, m) => (m === n ? { ...x, grams: Number(t.replace(/\D/g, '')) || 0 } : x)))}
                  keyboardType="number-pad"
                  accessibilityLabel={`Gramm ${food?.name ?? ''}`}
                  className="w-16 rounded-sm bg-surface-2 px-2 py-1.5 text-right text-[17px] text-ink"
                />
                <Text className="text-[15px] text-ink-2">{food?.unit ?? 'g'}</Text>
                <Pressable onPress={() => onChange(value.filter((_, m) => m !== n))} accessibilityLabel={t('Zutat entfernen')} hitSlop={8}>
                  <X size={18} color={c.ink3} />
                </Pressable>
              </View>
            )
          })}
        </Group>
      ) : null}
      <Text className="px-1 text-[13px] text-ink-2">{t('Zusammen {kcal}', { kcal: kcal(nutrientsOf(value, foods).kcal) })}</Text>
      <View className="flex-row items-center gap-2">
        <View className="flex-1">
          <SearchField value={query} onChangeText={setQuery} placeholder={t('Zutat hinzufügen')} />
        </View>
        <IconButton icon={ScanBarcode} label={t('Barcode scannen')} onPress={scan} />
      </View>
      {q ? (
        <Group>
          {search.foods.map((food) => (
            <FoodRow key={food.id} food={food} onPress={() => add(food)} />
          ))}
          <ListRow key="own" title={t('„{q}“ selbst anlegen', { q })} sub={search.loading ? t('Suche auch Markenprodukte …') : t('Eigenes Produkt mit Werten von der Packung')} onPress={create} />
        </Group>
      ) : null}
    </View>
  )
}
