import { Text, View } from 'react-native'
import type { Recipe } from '@shared/types.ts'
import { dishTint, recipeEmoji } from '@/data/art'
import type { EmojiName } from '@/data/emoji'
import { useThemeColors } from '@/theme/colors'
import { Emoji } from './Emoji'

/** Dish picture: emoji on a soft tinted square (as in the recipe book and meal cards). */
export function DishTile({ recipe, size = 76, emoji }: { recipe: Pick<Recipe, 'name' | 'emoji'>; size?: number; emoji?: EmojiName }) {
  const c = useThemeColors()
  return (
    <View className="items-center justify-center rounded-tile" style={{ width: size, height: size, backgroundColor: c[dishTint(recipe.name)] }}>
      <Emoji name={emoji ?? recipeEmoji(recipe)} size={size * 0.55} />
    </View>
  )
}

/** Small uppercase label like FRÜHSTÜCK. */
export function Overline({ children }: { children: string }) {
  return <Text className="text-[13px] font-semibold uppercase tracking-wide text-ink-2">{children}</Text>
}
