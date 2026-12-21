import { Image } from 'expo-image'
import { router } from 'expo-router'
import { Star } from 'lucide-react-native'
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native'
import type { RecipePreview } from '@shared/ingredients.ts'
import { useDiscover } from '@/lib/discover'
import { kcal, number } from '@/lib/format'
import { useThemeColors } from '@/theme/colors'
import { SectionHeader } from './ui'
import { t } from '@/lib/i18n'

const open = (recipe: RecipePreview) => router.push({ pathname: '/recipe/chefkoch', params: { id: recipe.id } })

const meta = (r: RecipePreview) => [r.minutes && `${r.minutes} Min`, r.kcal && kcal(r.kcal)].filter(Boolean).join(' · ')

/** Picture card of a Chefkoch recipe. */
export function DiscoverCard({ recipe, width, height }: { recipe: RecipePreview; width: number; height: number }) {
  const c = useThemeColors()
  return (
    <Pressable onPress={() => open(recipe)} accessibilityRole="button" accessibilityLabel={recipe.name} style={{ width }} className="gap-1.5 active:opacity-80">
      <View className="overflow-hidden rounded-tile bg-surface-2" style={{ height }}>
        <Image source={recipe.image} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={150} />
        {recipe.rating ? (
          <View className="absolute left-2 top-2 flex-row items-center gap-1 rounded-chip bg-black/55 px-2 py-0.5">
            <Star size={12} color="#FFD36B" fill="#FFD36B" />
            <Text className="text-[12px] font-semibold text-white">{number(recipe.rating, 1)}</Text>
          </View>
        ) : null}
      </View>
      <Text className="text-[15px] font-semibold text-ink" numberOfLines={2}>
        {recipe.name}
      </Text>
      <Text className="text-[13px]" style={{ color: c.ink2 }}>
        {meta(recipe)}
      </Text>
    </Pressable>
  )
}

/** Entdecken on Heute: a slider of popular recipes. */
export function DiscoverSlider() {
  const { recipes, loading } = useDiscover()
  if (!loading && !recipes.length) return null
  return (
    <View className="gap-2">
      <SectionHeader title={t('Entdecken')} action={{ label: t('Alle'), onPress: () => router.navigate({ pathname: '/rezepte', params: { tab: 'entdecken' } }) }} />
      {loading ? (
        <ActivityIndicator className="py-8" />
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-3 pr-4" className="-mr-4">
          {recipes.slice(0, 10).map((r) => (
            <DiscoverCard key={r.id} recipe={r} width={220} height={150} />
          ))}
        </ScrollView>
      )}
    </View>
  )
}

/** Entdecken in the recipe book: search Chefkoch, two columns. */
export function DiscoverGrid({ query, tile }: { query: string; tile: number }) {
  const { recipes, loading, error } = useDiscover(query)
  if (loading) return <ActivityIndicator className="py-10" />
  if (!recipes.length)
    return <Text className="px-1 py-6 text-center text-[15px] text-ink-2">{error ? t('Gerade keine Verbindung zu Chefkoch.') : t('Nichts gefunden.')}</Text>
  return (
    <View className="flex-row flex-wrap justify-between gap-y-4">
      {recipes.map((r) => (
        <DiscoverCard key={r.id} recipe={r} width={tile} height={tile * 0.75} />
      ))}
    </View>
  )
}
