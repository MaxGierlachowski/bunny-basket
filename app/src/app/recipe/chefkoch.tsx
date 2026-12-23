import { Image } from 'expo-image'
import { router, useLocalSearchParams } from 'expo-router'
import { ChevronLeft, Clock, Star } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { ActivityIndicator, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { ImportedRecipe } from '@shared/ingredients.ts'
import { Badge, Button, Card, Group, IconButton, ListRow, SectionHeader } from '@/components/ui'
import { saveImported } from '@/lib/actions'
import { api, errorText } from '@/lib/api'
import { number } from '@/lib/format'
import { useFoods, useRows } from '@/store'
import { t } from '@/lib/i18n'

/** A Chefkoch recipe from Entdecken: look at it, then keep it in the book or plan it right away. */
export default function ChefkochRecipe() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const insets = useSafeAreaInsets()
  const foods = useFoods()
  const [recipe, setRecipe] = useState<ImportedRecipe | null>(null)
  const [error, setError] = useState('')
  const saved = useRows('recipe').find((r) => recipe && r.source === recipe.source)

  useEffect(() => {
    api<ImportedRecipe>(`/api/recipes/chefkoch/${id}`).then(setRecipe, (e) => setError(errorText(e)))
  }, [id])

  const keep = () => saved?.id ?? saveImported(recipe!, foods, 'chefkoch')

  return (
    <View className="flex-1 bg-ground">
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
        {recipe?.image ? <Image source={recipe.image} style={{ width: '100%', height: insets.top + 280 }} contentFit="cover" transition={150} /> : <View style={{ height: insets.top + 64 }} />}
        <View className="absolute inset-x-4" style={{ top: insets.top + 8 }}>
          <IconButton icon={ChevronLeft} label={t('Zurück')} onPress={router.back} />
        </View>
        {!recipe ? (
          <View className="items-center gap-3 p-8">
            {error ? <Text className="text-center text-[15px] text-ink-2">{error}</Text> : <ActivityIndicator />}
          </View>
        ) : (
          <View className="-mt-6 gap-4 rounded-t-sheet bg-ground px-4 pt-5">
            <View className="flex-row flex-wrap gap-2">
              {recipe.minutes ? <Badge label={`${recipe.minutes} Min`} tone="neutral" icon={Clock} /> : null}
              {recipe.rating ? <Badge label={number(recipe.rating, 1)} tone="neutral" icon={Star} /> : null}
              <Badge label="Chefkoch" tone="primary" />
            </View>
            <Text accessibilityRole="header" className="text-[28px] font-bold text-ink">
              {recipe.name}
            </Text>
            {recipe.nutrition ? (
              <Card className="flex-row justify-around">
                {[
                  [number(recipe.nutrition.kcal), t('kcal / Portion')],
                  [`${recipe.nutrition.protein} g`, t('Eiweiß')],
                  [`${recipe.nutrition.carbs} g`, t('Kohlenhydr.')],
                  [`${recipe.nutrition.fat} g`, t('Fett')],
                ].map(([value, label]) => (
                  <View key={label} className="items-center">
                    <Text className="text-[20px] font-bold text-ink">{value}</Text>
                    <Text className="text-[12px] text-ink-2">{label}</Text>
                  </View>
                ))}
              </Card>
            ) : null}
            <SectionHeader title={recipe.servings === 1 ? t('Zutaten für 1 Portion') : t('Zutaten für {n} Portionen', { n: recipe.servings })} />
            <Group>
              {recipe.items.map((item, n) => (
                <ListRow key={n} title={item.text} />
              ))}
            </Group>
            {recipe.steps.length ? (
              <>
                <SectionHeader title={t('Zubereitung')} />
                <Card className="gap-4">
                  {recipe.steps.map((step, n) => (
                    <View key={n} className="flex-row gap-3">
                      <Text className="w-6 text-[17px] font-bold text-primary">{n + 1}</Text>
                      <Text className="flex-1 text-[17px] leading-6 text-ink">{step}</Text>
                    </View>
                  ))}
                </Card>
              </>
            ) : null}
            <Text className="px-1 text-[12px] text-ink-3">{t('Rezept und Bild von chefkoch.de')}</Text>
          </View>
        )}
      </ScrollView>
      {recipe ? (
        <View className="absolute inset-x-0 bottom-0 flex-row gap-2 border-t border-line bg-ground px-4 pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
          <Button label={t('Einplanen')} className="flex-1" onPress={() => router.push({ pathname: '/plan/when', params: { recipeId: keep() } })} />
          <Button label={saved ? t('Im Rezeptbuch') : t('Ins Rezeptbuch')} variant="soft" className="flex-1" onPress={() => router.replace(`/recipe/${keep()}`)} />
        </View>
      ) : null}
    </View>
  )
}
