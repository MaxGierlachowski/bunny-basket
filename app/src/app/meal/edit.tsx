import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { nutrientsOf, round } from '@shared/nutrition.ts'
import type { Meal } from '@shared/types.ts'
import { dialog } from '@/lib/dialog'
import { EmojiPicker } from '@/components/EmojiPicker'
import { IngredientEditor } from '@/components/IngredientEditor'
import { Button, SheetHeader, TextField } from '@/components/ui'
import { number } from '@/lib/format'
import { newId, useApp, useFoods } from '@/store'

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
    dialog('Mahlzeit löschen?', meal.name, [
      { text: 'Abbrechen', style: 'cancel' },
      {
        text: 'Löschen',
        style: 'destructive',
        onPress: () => {
          useApp.getState().remove('meal', meal.id)
          router.back()
        },
      },
    ])

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-ground">
      <View className="px-4" style={{ paddingTop: Platform.OS === 'android' ? insets.top : 8 }}>
        <SheetHeader title={existing ? 'Mahlzeit bearbeiten' : 'Neue Mahlzeit'} left={{ label: 'Abbrechen', onPress: router.back }} right={{ label: 'Sichern', onPress: save, disabled: !meal.name.trim() || !meal.ingredients.length }} />
      </View>
      <ScrollView contentContainerClassName="gap-4 px-4 pt-2" contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <TextField label="Name" value={meal.name} onChangeText={(name) => setMeal({ ...meal, name })} placeholder="z.B. Frühstücksburrito" autoFocus={!existing} />
        <EmojiPicker value={meal.emoji ?? 'burrito'} onChange={(emoji) => setMeal({ ...meal, emoji })} />
        <Text className="px-1 text-[13px] font-semibold text-ink-2">ZUTATEN FÜR EINE PORTION</Text>
        <IngredientEditor value={meal.ingredients} onChange={(ingredients) => setMeal({ ...meal, ingredients })} />
        <View className="flex-row justify-around rounded-card bg-surface p-4">
          {[
            [number(n.kcal), 'kcal'],
            [`${n.protein} g`, 'Eiweiß'],
            [`${n.carbs} g`, 'Kohlenhydr.'],
            [`${n.fat} g`, 'Fett'],
          ].map(([value, label]) => (
            <View key={label} className="items-center">
              <Text className="text-[20px] font-bold text-ink">{value}</Text>
              <Text className="text-[12px] text-ink-2">{label}</Text>
            </View>
          ))}
        </View>
        {existing ? <Button label="Mahlzeit löschen" variant="danger" onPress={remove} /> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
