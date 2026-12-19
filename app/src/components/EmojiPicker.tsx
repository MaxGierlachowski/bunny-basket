import { Pressable, ScrollView } from 'react-native'
import type { EmojiName } from '@/data/emoji'
import { cn } from '@/lib/utils'
import { Emoji } from './Emoji'

/** Dishes and foods that fit a recipe or Mahlzeit. */
export const DISH_EMOJI: EmojiName[] = [
  'fork-and-knife-with-plate', 'shallow-pan-of-food', 'pot-of-food', 'curry-rice', 'spaghetti', 'green-salad', 'bento-box', 'bowl-with-spoon',
  'burrito', 'taco', 'sandwich', 'pizza', 'pancakes', 'waffle', 'dumpling', 'stuffed-flatbread', 'falafel', 'french-fries', 'poultry-leg',
  'cut-of-meat', 'fish', 'shrimp', 'egg', 'cooked-rice', 'beans', 'leafy-green', 'broccoli', 'carrot', 'tomato', 'avocado', 'mushroom',
  'roasted-sweet-potato', 'croissant', 'bread', 'pie', 'shortcake', 'doughnut', 'cookie', 'strawberry', 'banana', 'teacup-without-handle',
]

/** A row of pictures to choose the icon of an own recipe. */
export function EmojiPicker({ value, onChange }: { value?: string; onChange: (name: EmojiName) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
      {DISH_EMOJI.map((name) => (
        <Pressable
          key={name}
          onPress={() => onChange(name)}
          accessibilityRole="button"
          accessibilityLabel={name}
          accessibilityState={{ selected: value === name }}
          className={cn('size-14 items-center justify-center rounded-tile border-2', value === name ? 'border-primary bg-primary-soft' : 'border-transparent bg-surface')}
        >
          <Emoji name={name} size={34} />
        </Pressable>
      ))}
    </ScrollView>
  )
}
