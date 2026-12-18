import { SvgXml } from 'react-native-svg'
import { EMOJI, type EmojiName } from '@/data/emoji'

/** A Fluent Emoji picture (bundled, works offline). */
export function Emoji({ name, size = 32 }: { name: EmojiName; size?: number }) {
  return <SvgXml xml={EMOJI[name] ?? EMOJI['fork-and-knife-with-plate']} width={size} height={size} />
}
