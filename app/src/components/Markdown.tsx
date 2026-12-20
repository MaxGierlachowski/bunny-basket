import { Fragment } from 'react'
import { Text, View } from 'react-native'
import { cn } from '@/lib/utils'

/** **bold**, *italic* and `code` inside a line. */
function Inline({ text }: { text: string }) {
  return text.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|_[^_\s][^_]*_|`[^`]+`)/g).map((part, i) => {
    if (/^\*\*.+\*\*$/.test(part)) return <Text key={i} className="font-semibold">{part.slice(2, -2)}</Text>
    if (/^[*_].+[*_]$/.test(part)) return <Text key={i} className="italic">{part.slice(1, -1)}</Text>
    if (/^`.+`$/.test(part)) return <Text key={i} className="font-mono">{part.slice(1, -1)}</Text>
    return <Fragment key={i}>{part}</Fragment>
  })
}

/**
 * The bit of Markdown Buddy writes: headings, lists, numbered steps, bold, italic, code and paragraphs.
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
