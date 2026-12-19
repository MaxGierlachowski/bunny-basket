import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, Switch, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { Recipe } from '@shared/types.ts'
import { EmojiPicker } from '@/components/EmojiPicker'
import { IngredientEditor } from '@/components/IngredientEditor'
import { Segmented, SheetHeader, Stepper, TextField } from '@/components/ui'
import { saveRecipe } from '@/lib/actions'
import { newId, useApp } from '@/store'
import { useThemeColors } from '@/theme/colors'

const EMPTY: Recipe = { id: '', name: '', servings: 2, category: 'alltag', ingredients: [], steps: [] }

/** New or edited recipe. Imports arrive here as a draft too. */
export default function EditRecipe() {
  const c = useThemeColors()
  const insets = useSafeAreaInsets()
  const { id } = useLocalSearchParams<{ id?: string }>()
  const existing = useApp((s) => (id ? s.recipe[id] : undefined))
  const [recipe, setRecipe] = useState<Recipe>(existing ?? { ...EMPTY, id: newId() })
  const [steps, setSteps] = useState(recipe.steps.join('\n'))
  const set = (patch: Partial<Recipe>) => setRecipe({ ...recipe, ...patch })

  const save = () => {
    saveRecipe({ ...recipe, name: recipe.name.trim(), steps: steps.split('\n').map((s) => s.trim()).filter(Boolean) })
    router.back()
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-ground">
      <View className="px-4" style={{ paddingTop: Platform.OS === 'android' ? insets.top : 8 }}>
        <SheetHeader title={existing ? 'Rezept bearbeiten' : 'Neues Rezept'} left={{ label: 'Abbrechen', onPress: router.back }} right={{ label: 'Sichern', onPress: save, disabled: !recipe.name.trim() }} />
      </View>
      <ScrollView contentContainerClassName="gap-4 px-4 pt-2" contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <TextField label="Name" value={recipe.name} onChangeText={(name) => set({ name })} placeholder="z.B. Kaiserschmarrn" autoFocus={!existing} />
        {!recipe.image ? (
          <>
            <Text className="px-1 text-[13px] font-semibold text-ink-2">Bild</Text>
            <EmojiPicker value={recipe.emoji} onChange={(emoji) => set({ emoji })} />
          </>
        ) : null}
        <Segmented
          options={[
            { value: 'alltag', label: 'Alltag' },
            { value: 'prep', label: 'Prep' },
            { value: 'fruehstueck', label: 'Frühstück' },
            { value: 'snack', label: 'Snack' },
          ]}
          value={recipe.category}
          onChange={(category) => set({ category })}
        />
        <View className="flex-row items-center justify-between rounded-card bg-surface p-3">
          <Text className="text-[17px] text-ink">{recipe.category === 'prep' ? 'Boxen' : 'Portionen'}</Text>
          <Stepper value={recipe.servings} onChange={(servings) => set({ servings })} min={1} max={40} />
        </View>
        <View className="flex-row items-center justify-between rounded-card bg-surface p-3">
          <Text className="text-[17px] text-ink">Dauer</Text>
          <Stepper value={recipe.minutes ?? 30} onChange={(minutes) => set({ minutes })} step={5} min={5} max={600} format={(v) => `${v} Min`} />
        </View>
        <View className="flex-row items-center justify-between rounded-card bg-surface p-3">
          <Text className="text-[17px] text-ink">Einfrierbar</Text>
          <Switch value={!!recipe.freezable} onValueChange={(freezable) => set({ freezable })} trackColor={{ true: c.primary }} />
        </View>
        <Text className="px-1 text-[15px] font-semibold text-ink">Zutaten für alle {recipe.servings} Portionen</Text>
        <IngredientEditor value={recipe.ingredients} onChange={(ingredients) => set({ ingredients })} />
        <TextField label="Zubereitung, ein Schritt pro Zeile" value={steps} onChangeText={setSteps} multiline textAlignVertical="top" style={{ minHeight: 140 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
