import { router, useLocalSearchParams } from 'expo-router'
import { ChevronLeft, Clock, CookingPot, Ellipsis, Heart, Share as ShareIcon, Snowflake } from 'lucide-react-native'
import { useState } from 'react'
import { Image } from 'expo-image'
import { Pressable, ScrollView, Share, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { shortName } from '@shared/foods.ts'
import { recipePortion, round } from '@shared/nutrition.ts'
import { Emoji } from '@/components/Emoji'
import { Badge, Button, Card, Group, IconButton, ListRow, SectionHeader, Stepper } from '@/components/ui'
import { dishTint, recipeEmoji } from '@/data/art'
import { LetterTile } from '@/components/FoodRow'
import { planToList } from '@/lib/actions'
import { dialog } from '@/lib/dialog'
import { grams, number } from '@/lib/format'
import { useApp, useFoods, useRecipes } from '@/store'
import { useThemeColors } from '@/theme/colors'

const CATEGORY = { alltag: 'Alltag', prep: 'Prep', fruehstueck: 'Frühstück', snack: 'Snack' }

const hostOf = (url?: string) => {
  try {
    return new URL(url ?? '').hostname.replace(/^www\./, '')
  } catch {
    return 'der Quelle'
  }
}

export default function RecipeDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const c = useThemeColors()
  const insets = useSafeAreaInsets()
  const foods = useFoods()
  const recipe = useRecipes().get(id)
  const [portions, setPortions] = useState(recipe?.servings ?? 2)
  const [ticked, setTicked] = useState<string[]>([])
  if (!recipe) return null

  const portion = round(recipePortion(recipe, foods))
  const fromSource = !!recipe.nutrition && portion.kcal === Math.round(recipe.nutrition.kcal)
  const factor = portions / recipe.servings
  const prep = recipe.category === 'prep'
  const missing = recipe.ingredients.filter((i) => !foods.get(i.foodId)?.per100.kcal && i.grams > 5)
  const favorite = () => useApp.getState().put('recipe', { ...recipe, favorite: !recipe.favorite })

  const more = () =>
    dialog(recipe.name, undefined, [
      { text: 'Bearbeiten', onPress: () => router.push({ pathname: '/recipe/edit', params: { id: recipe.id } }) },
      {
        text: 'Löschen',
        style: 'destructive',
        onPress: () => {
          useApp.getState().remove('recipe', recipe.id)
          router.back()
        },
      },
      { text: 'Abbrechen', style: 'cancel' },
    ])

  const share = () =>
    Share.share({
      message: `${recipe.name} (${recipe.servings} Portionen)\n\n${recipe.ingredients.map((i) => `• ${i.text ?? `${grams(i.grams)} ${foods.get(i.foodId)?.name ?? ''}`}`).join('\n')}\n\n${recipe.steps.map((s, n) => `${n + 1}. ${s}`).join('\n')}`,
    })

  return (
    <View className="flex-1 bg-ground">
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
        {recipe.image ? (
          <Image source={recipe.image} style={{ width: '100%', height: insets.top + 280 }} contentFit="cover" transition={150} />
        ) : (
          <View className="items-center justify-end pb-10" style={{ backgroundColor: c[dishTint(recipe.name)], paddingTop: insets.top + 56, minHeight: 240 }}>
            <Emoji name={recipeEmoji(recipe)} size={128} />
          </View>
        )}
        <View className="absolute inset-x-4 flex-row justify-between" style={{ top: insets.top + 8 }}>
          <IconButton icon={ChevronLeft} label="Zurück" onPress={router.back} />
          <View className="flex-row gap-2">
            <Pressable onPress={favorite} accessibilityRole="button" accessibilityLabel={recipe.favorite ? 'Kein Favorit mehr' : 'Als Favorit merken'} hitSlop={6} className="size-9 items-center justify-center rounded-full border border-line bg-surface active:opacity-70">
              <Heart size={18} color={recipe.favorite ? c.danger : c.ink} fill={recipe.favorite ? c.danger : 'transparent'} />
            </Pressable>
            <IconButton icon={ShareIcon} label="Teilen" onPress={share} />
            <IconButton icon={Ellipsis} label="Mehr" onPress={more} />
          </View>
        </View>
        <View className="-mt-6 gap-4 rounded-t-sheet bg-ground px-4 pt-5">
          <View className="flex-row flex-wrap gap-2">
            {prep ? <Badge label="Prep" tone="prep" icon={CookingPot} /> : <Badge label={CATEGORY[recipe.category]} tone="neutral" />}
            {recipe.freezable ? <Badge label="Einfrierbar" tone="prep" icon={Snowflake} /> : null}
            {recipe.minutes ? <Badge label={`${recipe.minutes} Min`} tone="neutral" icon={Clock} /> : null}
            {recipe.favorite ? <Badge label="Favorit" tone="primary" icon={Heart} /> : null}
          </View>
          <View>
            <Text accessibilityRole="header" className="text-[28px] font-bold text-ink">
              {recipe.name}
            </Text>
            <Text className="text-[13px] text-ink-2">
              {recipe.source ? `Von ${hostOf(recipe.source)}${recipe.rating ? ` · ★ ${number(recipe.rating, 1)}` : ''}` : 'Eigenes Rezept'}
              {recipe.cookedAt ? ` · zuletzt gekocht am ${new Date(recipe.cookedAt).toLocaleDateString('de-AT')}` : ''}
            </Text>
          </View>
          <Card className="flex-row justify-around">
            {[
              [number(portion.kcal), prep ? 'kcal / Box' : 'kcal / Portion'],
              [`${portion.protein} g`, 'Eiweiß'],
              [`${portion.carbs} g`, 'Kohlenhydr.'],
              [`${portion.fat} g`, 'Fett'],
            ].map(([value, label]) => (
              <View key={label} className="items-center">
                <Text className="text-[20px] font-bold text-ink">{value}</Text>
                <Text className="text-[12px] text-ink-2">{label}</Text>
              </View>
            ))}
          </Card>
          {fromSource ? (
            <Text className="px-1 text-[13px] text-ink-2">Nährwerte laut {hostOf(recipe.source)}, weil nicht alle Zutaten in der Datenbank sind.</Text>
          ) : missing.length ? (
            <Text className="px-1 text-[13px] text-ink-2">Ohne Nährwerte: {missing.map((i) => foods.get(i.foodId)?.name).join(', ')}. Die kcal sind deshalb eher zu niedrig.</Text>
          ) : null}
          <Card className="gap-3">
            <View className="flex-row items-center justify-between">
              <View>
                <Text className="text-[13px] text-ink-2">{prep ? 'Charge' : 'Portionen'}</Text>
                <Text className="text-[17px] font-bold text-ink">{prep ? `${portions} Boxen` : `${portions} Portionen`}</Text>
              </View>
              <Stepper value={portions} onChange={setPortions} min={1} max={40} />
            </View>
            {prep ? (
              <View className="flex-row justify-between border-t border-line pt-3">
                {[
                  ['Kühlschrank', '3 bis 4 Tage'],
                  ['Gefrierfach', recipe.freezable ? '3 Monate' : 'nicht ideal'],
                  ['Auftauen', 'Über Nacht'],
                ].map(([label, value]) => (
                  <View key={label}>
                    <Text className="text-[13px] text-ink-2">{label}</Text>
                    <Text className="text-[15px] font-bold text-ink">{value}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </Card>
          <SectionHeader title={`Zutaten für ${portions} ${prep ? 'Boxen' : 'Portionen'}`} />
          <Group>
            {recipe.ingredients.map((i, n) => {
              const food = foods.get(i.foodId)
              const key = `${i.foodId}-${n}`
              const done = ticked.includes(key)
              return (
                <ListRow
                  key={key}
                  left={
                    <View className={`size-6 items-center justify-center rounded-full border-2 ${done ? 'border-primary bg-primary' : 'border-ink-3'}`}>
                      {done ? <Text className="text-[12px] font-bold text-on-primary">✓</Text> : null}
                    </View>
                  }
                  title={food ? shortName(food) : 'Unbekannte Zutat'}
                  sub={i.text}
                  value={`${number(Math.round(i.grams * factor))} ${food?.unit ?? 'g'}`}
                  right={<LetterTile name={food ? shortName(food) : '?'} size={26} />}
                  onPress={() => setTicked(done ? ticked.filter((t) => t !== key) : [...ticked, key])}
                />
              )
            })}
          </Group>
          {recipe.steps.length ? (
            <>
              <SectionHeader title="Zubereitung" />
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
        </View>
      </ScrollView>
      <View className="absolute inset-x-0 bottom-0 flex-row gap-2 border-t border-line bg-ground px-4 pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
        <Button label="Einplanen" className="flex-1" onPress={() => router.push({ pathname: '/plan/when', params: { recipeId: recipe.id } })} />
        <Button
          label="Auf die Liste"
          variant="soft"
          className="flex-1"
          onPress={() => {
            const n = planToList([{ id: '', day: '', slot: 'abend', recipeId: recipe.id, portions }], new Map([[recipe.id, recipe]]), foods)
            dialog('Auf der Liste', `${n} Zutaten für ${portions} Portionen.`)
          }}
        />
        <Pressable onPress={() => router.push({ pathname: '/cook/[id]', params: { id: recipe.id, portions: String(portions) } })} className="h-[50px] items-center justify-center rounded-button bg-primary-soft px-4 active:opacity-80">
          <Text className="text-[17px] font-semibold text-primary">Kochen</Text>
        </Pressable>
      </View>
    </View>
  )
}
