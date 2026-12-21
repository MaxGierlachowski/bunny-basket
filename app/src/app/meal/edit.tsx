import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Platform, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { nutrientsOf, round } from '@shared/nutrition.ts'
import type { Meal } from '@shared/types.ts'
import { dialog } from '@/lib/dialog'
import { EmojiPicker } from '@/components/EmojiPicker'
import { IngredientEditor } from '@/components/IngredientEditor'
import { Button, KeyboardSafe, SheetHeader, TextField } from '@/components/ui'
import { number } from '@/lib/format'
import { newId, useApp, useFoods } from '@/store'
import { t } from '@/lib/i18n'

/** Mahlzeit: a fixed set of ingredients per portion, e.g. the Frühstücksburrito. One tap logs it. */
export default function EditMeal() {
  const insets = useSafeAreaInsets()
  const foods = useFoods()
  const { id } = useLocalSearchParams<{ id?: string }>()
  const existing = useApp((s) => (id ? s.meal[id] : undefined))
  const [meal, setMeal] = useState<Meal>(existing ?? { id: newId(), name: '', ingredients: [] })
  const n = round(nutrientsOf(meal.ingredients, foods))

  const save = () => {
    useApp.getState().put('meal', { ...meal, name: meal.name.trim() })
    router.back()
  }
  const remove = () =>
    dialog(t('Mahlzeit löschen?'), meal.name, [
      { text: t('Abbrechen'), style: 'cancel' },
      {
        text: t('Löschen'),
        style: 'destructive',
        onPress: () => {
          useApp.getState().remove('meal', meal.id)
          router.back()
        },
      },
    ])

  return (
    <KeyboardSafe className="bg-ground">
      <View className="px-4" style={{ paddingTop: Platform.OS === 'android' ? insets.top : 8 }}>
        <SheetHeader title={existing ? t('Mahlzeit bearbeiten') : t('Neue Mahlzeit')} left={{ label: t('Abbrechen'), onPress: router.back }} right={{ label: t('Sichern'), onPress: save, disabled: !meal.name.trim() || !meal.ingredients.length }} />
      </View>
      <ScrollView contentContainerClassName="gap-4 px-4 pt-2" contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <TextField label={t('Name')} value={meal.name} onChangeText={(name) => setMeal({ ...meal, name })} placeholder={t('z.B. Frühstücksburrito')} autoFocus={!existing} />
        <EmojiPicker value={meal.emoji ?? 'burrito'} onChange={(emoji) => setMeal({ ...meal, emoji })} />
        <Text className="px-1 text-[13px] font-semibold text-ink-2">{t('ZUTATEN FÜR EINE PORTION')}</Text>
        <IngredientEditor value={meal.ingredients} onChange={(ingredients) => setMeal({ ...meal, ingredients })} />
        <View className="flex-row justify-around rounded-card bg-surface p-4">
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
        </View>
        {existing ? <Button label={t('Mahlzeit löschen')} variant="danger" onPress={remove} /> : null}
      </ScrollView>
    </KeyboardSafe>
  )
}
