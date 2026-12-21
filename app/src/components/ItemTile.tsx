import { Check, CookingPot } from 'lucide-react-native'
import { Pressable, Text, View } from 'react-native'
import type { Department } from '@shared/types.ts'
import { foodEmoji } from '@/data/art'
import { cn } from '@/lib/utils'
import { useThemeColors } from '@/theme/colors'
import { Emoji } from './Emoji'
import { t } from '@/lib/i18n'

export type TileState = 'open' | 'cart' | 'catalog' | 'recipe' | 'partner'

/** Bring style tile: orange when it is on the list, grey with a check once it is in the cart. */
export function ItemTile({ name, department, qty, state, size, onPress, onLongPress }: { name: string; department: Department; qty?: string; state: TileState; size: number; onPress: () => void; onLongPress?: () => void }) {
  const c = useThemeColors()
  const onList = state === 'open' || state === 'recipe' || state === 'partner'
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}${qty ? `, ${qty}` : ''}`}
      accessibilityState={{ checked: state === 'cart' }}
      accessibilityHint={state === 'catalog' ? t('Auf die Liste') : state === 'cart' ? t('Zurück auf die Liste') : t('In den Wagen')}
      style={[{ width: size, height: size }, state === 'partner' && { borderWidth: 2, borderColor: c.personDiana }]}
      className={cn(
        'items-center justify-center gap-0.5 rounded-tile px-1 active:opacity-75',
        onList && 'bg-accent',
        state === 'catalog' && 'border border-line bg-surface',
        state === 'cart' && 'bg-surface-2 opacity-60',
      )}
    >
      <View style={state === 'cart' ? { opacity: 0.5 } : undefined}>
        <Emoji name={foodEmoji({ name, department })} size={size * 0.38} />
      </View>
      {/* Long words get a real hyphen and shrink a little instead of breaking anywhere ("Cherrytomate/n") */}
      <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75} android_hyphenationFrequency="normal" className={cn('text-center text-[12px] font-semibold leading-tight', onList ? 'text-[#1C2620]' : state === 'cart' ? 'text-ink-2' : 'text-ink')}>
        {name}
      </Text>
      {qty ? (
        <Text numberOfLines={1} className={cn('text-[11px]', onList ? 'text-[#1C2620]/80' : 'text-ink-2')}>
          {qty}
        </Text>
      ) : null}
      {state === 'cart' ? (
        <View className="absolute right-1.5 top-1.5">
          <Check size={14} color={c.primary} />
        </View>
      ) : null}
      {state === 'recipe' ? (
        <View className="absolute right-1.5 top-1.5">
          <CookingPot size={13} color="#1C2620" />
        </View>
      ) : null}
    </Pressable>
  )
}
