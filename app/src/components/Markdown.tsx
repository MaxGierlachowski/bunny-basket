import { Fragment } from 'react'
import { Linking, Text, View } from 'react-native'
import { dialog } from '@/lib/dialog'
import { t } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname
  } catch {
    return null
  }
}

/** A link shows the site it really goes to, and opens only after the full address was shown. */
function Link({ label, url }: { label: string; url: string }) {
  const host = hostOf(url)
  if (!host) return <>{label}</>
  const open = () => dialog(t('Link öffnen?'), url, [{ text: t('Abbrechen'), style: 'cancel' }, { text: t('Öffnen'), onPress: () => void Linking.openURL(url) }])
  return (
    <Text accessibilityRole="link" onPress={open} className="text-primary underline">
      {label === url ? host : label}
      {label === url ? null : <Text className="text-ink-2 no-underline">{` (${host})`}</Text>}
    </Text>
  )
}

/** **bold**, *italic*, `code` and links inside a line. */
function Inline({ text }: { text: string }) {
  return text.split(/(\[[^\]]+\]\(https?:\/\/[^)\s]+\)|https?:\/\/[^\s<>()]+|\*\*[^*]+\*\*|\*[^*\s][^*]*\*|_[^_\s][^_]*_|`[^`]+`)/g).map((part, i) => {
    const link = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(part)
    if (link) return <Link key={i} label={link[1]} url={link[2]} />
    if (/^https?:\/\//.test(part)) {
      const url = part.replace(/[.,;:!?]+$/, '')
      return <Fragment key={i}><Link label={url} url={url} />{part.slice(url.length)}</Fragment>
    }
    if (/^\*\*.+\*\*$/.test(part)) return <Text key={i} className="font-semibold">{part.slice(2, -2)}</Text>
    if (/^[*_].+[*_]$/.test(part)) return <Text key={i} className="italic">{part.slice(1, -1)}</Text>
    if (/^`.+`$/.test(part)) return <Text key={i} className="font-mono">{part.slice(1, -1)}</Text>
    return <Fragment key={i}>{part}</Fragment>
  })
}

/**
 * The bit of Markdown Buddy writes: headings, lists, numbered steps, bold, italic, code, links and paragraphs.
 * Small on purpose, so no library is needed.
 */
export function Markdown({ text, className }: { text: string; className?: string }) {
  const blocks = text.replace(/\r/g, '').split(/\n{2,}/)
  return (
    <View className="gap-2">
      {blocks.map((block, b) => (
        <View key={b} className="gap-1">
          {block.split('\n').map((line, l) => {
            const heading = /^#{1,6}\s+(.*)/.exec(line)
            if (heading)
              return (
                <Text key={l} className={cn(className, 'font-bold')}>
                  <Inline text={heading[1]} />
                </Text>
              )
            const item = /^\s*(?:[-*•]|(\d+)[.)])\s+(.*)/.exec(line)
            if (item)
              return (
                <View key={l} className="flex-row gap-2 pl-1">
                  <Text className={cn(className, 'min-w-[14px]')}>{item[1] ? `${item[1]}.` : '•'}</Text>
                  <Text className={cn(className, 'flex-1')}>
                    <Inline text={item[2]} />
                  </Text>
                </View>
              )
            if (/^\s*(---|\*\*\*)\s*$/.test(line)) return <View key={l} className="my-1 h-px bg-line" />
            return line.trim() ? (
              <Text key={l} className={className}>
                <Inline text={line} />
              </Text>
            ) : null
          })}
        </View>
      ))}
    </View>
  )
}
