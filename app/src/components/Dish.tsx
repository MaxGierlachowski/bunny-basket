import { Image } from 'expo-image'
import { Text, View } from 'react-native'
import type { Recipe } from '@shared/types.ts'
import { dishTint, recipeEmoji } from '@/data/art'
import type { EmojiName } from '@/data/emoji'
import { useThemeColors } from '@/theme/colors'
import { Emoji } from './Emoji'

/** Dish picture: the photo of an imported recipe, else its emoji on a soft tinted square. */
export function DishTile({ recipe, size = 76, emoji }: { recipe: Pick<Recipe, 'name' | 'emoji' | 'image'>; size?: number; emoji?: EmojiName }) {
  const c = useThemeColors()
  if (recipe.image && !emoji)
    return <Image source={recipe.image} style={{ width: size, height: size, borderRadius: 16 }} contentFit="cover" transition={150} accessible={false} />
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
