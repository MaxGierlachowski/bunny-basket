import type { ReactNode } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { cn } from '@/lib/utils'

export function Screen({ title, children }: { title: string; children: ReactNode }) {
  const insets = useSafeAreaInsets()
  return (
    <ScrollView className="flex-1 bg-ground" contentContainerClassName="gap-3 px-4 pb-10" contentContainerStyle={{ paddingTop: insets.top + 12 }}>
      <Text accessibilityRole="header" className="font-rounded text-[34px] text-ink">
        {title}
      </Text>
      {children}
    </ScrollView>
  )
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <View className={cn('rounded-card bg-surface p-4', className)}>{children}</View>
}

export function Row({ title, sub, value, onPress, done }: { title: string; sub?: string; value?: string; onPress?: () => void; done?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} className="flex-row items-center gap-3 border-b border-line bg-surface px-4 py-3" accessibilityState={{ checked: done }}>
      <View className="flex-1">
        <Text className={cn('text-[17px] text-ink', done && 'text-ink-3 line-through')}>{title}</Text>
        {sub ? <Text className="text-[13px] text-ink-2">{sub}</Text> : null}
      </View>
      {value ? <Text className="text-[15px] text-ink-2">{value}</Text> : null}
    </Pressable>
  )
}

export function Button({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" className="h-[50px] items-center justify-center rounded-button bg-primary active:opacity-80">
      <Text className="text-[17px] font-semibold text-on-primary">{label}</Text>
    </Pressable>
  )
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityState={{ selected }} className={cn('rounded-chip px-3 py-1.5', selected ? 'bg-primary' : 'bg-surface-2')}>
      <Text className={cn('text-[15px]', selected ? 'text-on-primary' : 'text-ink')}>{label}</Text>
    </Pressable>
  )
}

export function Caption({ children }: { children: ReactNode }) {
  return <Text className="px-1 pt-2 text-[13px] font-semibold text-ink-2">{children}</Text>
}
