import { router } from 'expo-router'
import { Pressable, Text, View } from 'react-native'
import { Bunny } from '@/components/Bunny'
import { Emoji } from '@/components/Emoji'
import { Sheet } from '@/components/ui'
import type { EmojiName } from '@/data/emoji'

const ACTIONS: { emoji: EmojiName; title: string; sub: string; go: () => void }[] = [
  { emoji: 'fork-and-knife-with-plate', title: 'Essen loggen', sub: 'Produkt, Mahlzeit, Rezept', go: () => router.replace('/log') },
  { emoji: 'shopping-cart', title: 'Auf die Liste', sub: 'Aus dem Katalog', go: () => router.navigate('/liste') },
  { emoji: 'spiral-calendar', title: 'Einplanen', sub: 'Rezept für einen Tag', go: () => router.replace('/plan/when') },
  { emoji: 'link', title: 'Rezept importieren', sub: 'Link von einer Seite', go: () => router.replace('/recipe/import') },
  { emoji: 'burrito', title: 'Neue Mahlzeit', sub: 'Zutaten pro Portion', go: () => router.replace('/meal/edit') },
  { emoji: 'camera-with-flash', title: 'Foto schätzen', sub: 'KI erkennt das Gericht', go: () => router.replace('/estimate') },
]

/** Hinzufügen: everything the QuickBar can start. */
export default function Add() {
  return (
    <Sheet>
      <Text accessibilityRole="header" className="pt-3 text-[28px] font-bold text-ink">
        Hinzufügen
      </Text>
      <View className="flex-row flex-wrap justify-between gap-y-3">
        {ACTIONS.map((a) => (
          <Pressable key={a.title} onPress={a.go} accessibilityRole="button" className="w-[48.5%] gap-1 rounded-card bg-surface p-4 active:opacity-75">
            <Emoji name={a.emoji} size={30} />
            <Text className="pt-2 text-[17px] font-bold text-ink">{a.title}</Text>
            <Text className="text-[13px] text-ink-2">{a.sub}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable onPress={() => router.replace('/buddy')} className="flex-row items-center gap-3 rounded-card bg-estimate-soft p-3 active:opacity-75">
        <Bunny pose="buddy" size={52} />
        <View className="flex-1">
          <Text className="text-[15px] font-bold text-ink">Oder sag es Buddy</Text>
          <Text className="text-[13px] text-ink-2">„Ich hatte ein Brötchen mit Käse“</Text>
        </View>
      </Pressable>
    </Sheet>
  )
}
