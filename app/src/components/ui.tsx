import type { LucideIcon } from 'lucide-react-native'
import { ChevronLeft, Minus, Plus, Search, X } from 'lucide-react-native'
import { router } from 'expo-router'
import { Children, isValidElement, useEffect, useState, type ReactNode } from 'react'
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View, type TextInputProps } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { cn } from '@/lib/utils'
import { useThemeColors } from '@/theme/colors'
import { Bunny, type BunnyPose } from './Bunny'
import { t } from '@/lib/i18n'

/** Large title header (NavHeader in the design): small caps subtitle, big title, round buttons on the right. */
export function Header({ subtitle, title, trailing }: { subtitle?: string; title: string; trailing?: ReactNode }) {
  return (
    <View className="flex-row items-end justify-between gap-3">
      <View className="flex-1">
        {subtitle ? <Text className="text-[13px] font-semibold uppercase tracking-wide text-ink-2">{subtitle}</Text> : null}
        <Text accessibilityRole="header" className="text-[34px] font-bold tracking-tight text-ink" numberOfLines={1}>
          {title}
        </Text>
      </View>
      {trailing ? <View className="flex-row gap-2 pb-1">{trailing}</View> : null}
    </View>
  )
}

/**
 * A tab screen: the header (and what goes under it, like a week switch) stays on top, the content scrolls
 * underneath. Room for the QuickBar at the bottom.
 */
export function Screen({ subtitle, title, trailing, sticky, children, footer }: { subtitle?: string; title: string; trailing?: ReactNode; sticky?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  const insets = useSafeAreaInsets()
  return (
    <View className="flex-1 bg-ground">
      <View className="z-10 gap-2 border-b border-line bg-ground px-4 pb-2" style={{ paddingTop: insets.top + 8 }}>
        <Header subtitle={subtitle} title={title} trailing={trailing} />
        {sticky}
      </View>
      <ScrollView contentContainerClassName="gap-3 px-4 pt-3" contentContainerStyle={{ paddingBottom: footer ? 96 : 32 }} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer}
    </View>
  )
}

export function IconButton({ icon: Icon, onPress, label, tone = 'light' }: { icon: LucideIcon; onPress: () => void; label: string; tone?: 'light' | 'dark' }) {
  const c = useThemeColors()
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      className={cn('size-9 items-center justify-center rounded-full active:opacity-70', tone === 'dark' ? 'bg-black/45' : 'border border-line bg-surface')}
    >
      <Icon size={18} color={tone === 'dark' ? '#fff' : c.ink} />
    </Pressable>
  )
}

export function Card({ children, className, onPress }: { children: ReactNode; className?: string; onPress?: () => void }) {
  const body = <View className={cn('rounded-card bg-surface p-4', className)}>{children}</View>
  return onPress ? (
    <Pressable onPress={onPress} className="active:opacity-80">
      {body}
    </Pressable>
  ) : (
    body
  )
}

type ButtonProps = { label: string; onPress: () => void; variant?: 'primary' | 'soft' | 'plain' | 'danger' | 'dark'; icon?: LucideIcon; disabled?: boolean; loading?: boolean; small?: boolean; className?: string }

export function Button({ label, onPress, variant = 'primary', icon: Icon, disabled, loading, small, className }: ButtonProps) {
  const c = useThemeColors()
  const text = { primary: c.onPrimary, soft: c.primary, plain: c.primary, danger: c.danger, dark: '#fff' }[variant]
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading }}
      className={cn(
        'flex-row items-center justify-center gap-2 rounded-button px-4 active:opacity-80',
        small ? 'h-10' : 'h-[50px]',
        { primary: 'bg-primary', soft: 'bg-primary-soft', plain: '', danger: 'bg-surface', dark: 'bg-[#1C2620]' }[variant],
        (disabled || loading) && 'opacity-50',
        className,
      )}
    >
      {loading ? <ActivityIndicator color={text} /> : Icon ? <Icon size={small ? 16 : 18} color={text} /> : null}
      <Text style={{ color: text }} className={cn('font-semibold', small ? 'text-[15px]' : 'text-[17px]')}>
        {label}
      </Text>
    </Pressable>
  )
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={cn('h-9 justify-center rounded-chip px-4', selected ? 'bg-primary' : 'border border-line bg-surface')}
    >
      <Text className={cn('text-[15px] font-medium', selected ? 'text-on-primary' : 'text-ink')}>{label}</Text>
    </Pressable>
  )
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  return (
    <View className="flex-row rounded-sm bg-surface-2 p-0.5" accessibilityRole="tablist">
      {options.map((o) => (
        <Pressable
          key={o.value}
          onPress={() => onChange(o.value)}
          accessibilityRole="tab"
          accessibilityState={{ selected: o.value === value }}
          className={cn('h-8 flex-1 items-center justify-center rounded-[8px]', o.value === value && 'bg-surface shadow-sm')}
        >
          <Text className={cn('text-[13px]', o.value === value ? 'font-semibold text-ink' : 'text-ink')}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  )
}

export function SearchField({ value, onChangeText, placeholder, autoFocus, onSubmit }: { value: string; onChangeText: (text: string) => void; placeholder: string; autoFocus?: boolean; onSubmit?: () => void }) {
  const c = useThemeColors()
  return (
    <View className="h-10 flex-row items-center gap-2 rounded-[12px] bg-surface-2 px-3">
      <Search size={18} color={c.ink2} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={c.ink3}
        autoFocus={autoFocus}
        onSubmitEditing={onSubmit}
        returnKeyType="search"
        autoCorrect={false}
        className="h-10 flex-1 text-[17px] text-ink"
        accessibilityLabel={placeholder}
      />
      {value ? (
        <Pressable onPress={() => onChangeText('')} accessibilityLabel={t('Suche leeren')} hitSlop={8}>
          <X size={16} color={c.ink2} />
        </Pressable>
      ) : null}
    </View>
  )
}

export function SectionHeader({ title, count, left, action }: { title: string; count?: number | string; left?: ReactNode; action?: { label: string; onPress: () => void } }) {
  return (
    <View className="h-8 flex-row items-center gap-2 px-1">
      {left}
      <Text accessibilityRole="header" className="flex-1 text-[15px] font-semibold text-ink" numberOfLines={1}>
        {title}
      </Text>
      {count !== undefined ? <Text className="text-[13px] text-ink-2">{count}</Text> : null}
      {action ? (
        <Pressable onPress={action.onPress} hitSlop={8} accessibilityRole="button">
          <Text className="text-[13px] font-semibold text-primary">{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

/** Rounded group of rows with hairlines in between (inset grouped list). */
export function Group({ children, className }: { children: ReactNode; className?: string }) {
  const rows = Children.toArray(children).filter(isValidElement)
  return (
    <View className={cn('overflow-hidden rounded-card bg-surface', className)}>
      {rows.map((row, i) => (
        <View key={row.key ?? i} className={cn(i > 0 && 'border-t border-line')}>
          {row}
        </View>
      ))}
    </View>
  )
}

export function ListRow({ left, title, sub, value, onPress, right, onLongPress }: { left?: ReactNode; title: string; sub?: string; value?: string; onPress?: () => void; right?: ReactNode; onLongPress?: () => void }) {
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} disabled={!onPress && !onLongPress} className="min-h-[56px] flex-row items-center gap-3 px-4 py-2.5 active:bg-surface-2">
      {left}
      <View className="flex-1">
        <Text className="text-[17px] text-ink" numberOfLines={2}>
          {title}
        </Text>
        {sub ? (
          <Text className="text-[13px] text-ink-2" numberOfLines={2}>
            {sub}
          </Text>
        ) : null}
      </View>
      {value ? <Text className="text-[15px] text-ink-2">{value}</Text> : null}
      {right}
    </Pressable>
  )
}

/** Minus, value, plus. With unit the value is a field to type in ("123 g"), for exact amounts. */
export function Stepper({ value, onChange, step = 1, min = 0, max = 99, format = String, unit }: { value: number; onChange: (value: number) => void; step?: number; min?: number; max?: number; format?: (value: number) => string; unit?: string }) {
  const c = useThemeColors()
  const round = (v: number) => Math.round(v * 100) / 100
  return (
    <View className="h-11 flex-row items-center rounded-button bg-surface-2 p-1">
      <Pressable onPress={() => onChange(round(Math.max(min, value - step)))} accessibilityLabel={t('Weniger')} className="size-9 items-center justify-center rounded-[10px] bg-surface active:opacity-70">
        <Minus size={18} color={c.ink} />
      </Pressable>
      {unit ? (
        <View className="min-w-[96px] flex-row items-baseline justify-center px-2">
          <TextInput
            value={value ? String(value) : ''}
            onChangeText={(t) => onChange(Math.min(max, Number(t.replace(/\D/g, '')) || 0))}
            onBlur={() => value < min && onChange(min)}
            keyboardType="number-pad"
            selectTextOnFocus
            accessibilityLabel={`Menge in ${unit}`}
            className="min-w-[40px] p-0 text-right text-[17px] font-semibold text-ink"
          />
          <Text className="pl-1 text-[17px] font-semibold text-ink">{unit}</Text>
        </View>
      ) : (
        <Text className="min-w-[72px] px-2 text-center text-[17px] font-semibold text-ink" accessibilityLiveRegion="polite">
          {format(value)}
        </Text>
      )}
      <Pressable onPress={() => onChange(round(Math.min(max, value + step)))} accessibilityLabel={t('Mehr')} className="size-9 items-center justify-center rounded-[10px] bg-surface active:opacity-70">
        <Plus size={18} color={c.ink} />
      </Pressable>
    </View>
  )
}

export function TextField({ label, className, ...props }: TextInputProps & { label?: string; className?: string }) {
  const c = useThemeColors()
  return (
    <View className={cn('gap-1', className)}>
      {label ? <Text className="px-1 text-[13px] font-semibold text-ink-2">{label}</Text> : null}
      <TextInput placeholderTextColor={c.ink3} accessibilityLabel={label ?? props.placeholder} className="min-h-[48px] rounded-button bg-surface px-4 py-3 text-[17px] text-ink" {...props} />
    </View>
  )
}

/** Header row of a sheet: Abbrechen, title, Fertig. */
export function SheetHeader({ title, left, right }: { title: string; left?: { label: string; onPress: () => void }; right?: { label: string; onPress: () => void; disabled?: boolean } }) {
  return (
    <View className="h-12 flex-row items-center justify-between">
      <Pressable onPress={left?.onPress} disabled={!left} hitSlop={8} className="min-w-[84px]">
        <Text className="text-[17px] text-primary">{left?.label}</Text>
      </Pressable>
      <Text accessibilityRole="header" className="flex-1 text-center text-[17px] font-semibold text-ink" numberOfLines={1}>
        {title}
      </Text>
      <Pressable onPress={right?.onPress} disabled={!right || right.disabled} hitSlop={8} className="min-w-[84px] items-end">
        <Text className={cn('text-[17px] font-semibold text-primary', right?.disabled && 'opacity-40')}>{right?.label}</Text>
      </Pressable>
    </View>
  )
}

export function Badge({ label, tone = 'primary', icon: Icon }: { label: string; tone?: 'primary' | 'prep' | 'estimate' | 'neutral'; icon?: LucideIcon }) {
  const c = useThemeColors()
  const color = { primary: c.primary, prep: c.prep, estimate: c.estimate, neutral: c.ink2 }[tone]
  return (
    <View className={cn('h-6 flex-row items-center gap-1 self-start rounded-chip px-2', { primary: 'bg-primary-soft', prep: 'bg-prep-soft', estimate: 'bg-estimate-soft', neutral: 'bg-surface-2' }[tone])}>
      {Icon ? <Icon size={13} color={color} /> : null}
      <Text style={{ color }} className="text-[13px] font-semibold">
        {label}
      </Text>
    </View>
  )
}

export function EmptyState({ pose = 'happy', title, text, action }: { pose?: BunnyPose; title: string; text?: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View className="items-center gap-3 px-6 py-8">
      <Bunny pose={pose} size={120} />
      <Text className="text-center text-[20px] font-bold text-ink">{title}</Text>
      {text ? <Text className="text-center text-[15px] text-ink-2">{text}</Text> : null}
      {action ? <Button label={action.label} onPress={action.onPress} className="mt-2 self-stretch" /> : null}
    </View>
  )
}

/**
 * Keeps a focused field above the keyboard. Expo apps are edge to edge, so Android no longer shrinks the window
 * for the keyboard. KeyboardAvoidingView measures inside a sheet wrongly there (its frame is relative to the sheet),
 * so on Android we pad by the keyboard height ourselves: every screen and sheet ends at the bottom of the display.
 */
export function KeyboardSafe({ children, className }: { children: ReactNode; className?: string }) {
  const keyboard = useKeyboardHeight()
  if (Platform.OS !== 'android')
    return (
      <KeyboardAvoidingView behavior="padding" className={cn('flex-1', className)}>
        {children}
      </KeyboardAvoidingView>
    )
  return (
    <View className={cn('flex-1', className)} style={{ paddingBottom: keyboard }}>
      {children}
    </View>
  )
}

function useKeyboardHeight() {
  const [height, setHeight] = useState(0)
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setHeight(e.endCoordinates.height))
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [])
  return height
}

/** Content of a sheet (presented as formSheet by the router): padded, scrolling. */
export function Sheet({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const insets = useSafeAreaInsets()
  if (!scroll)
    return (
      <KeyboardSafe>
        <View className="flex-1 bg-ground px-4 pt-2" style={{ paddingBottom: insets.bottom + 12 }}>
          {children}
        </View>
      </KeyboardSafe>
    )
  return (
    <KeyboardSafe>
      <ScrollView nestedScrollEnabled className="flex-1 bg-ground" contentContainerClassName="gap-3 px-4 pt-2" contentContainerStyle={{ paddingBottom: insets.bottom + 24 }} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </KeyboardSafe>
  )
}

/** A pushed page (settings): back button, large title, scrolling content. */
export function Page({ title, children }: { title: string; children: ReactNode }) {
  const insets = useSafeAreaInsets()
  const c = useThemeColors()
  return (
    <KeyboardSafe>
      <ScrollView className="flex-1 bg-ground" contentContainerClassName="gap-3 px-4" contentContainerStyle={{ paddingTop: insets.top + 4, paddingBottom: insets.bottom + 32 }} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={t('Zurück')} hitSlop={8} className="h-11 flex-row items-center self-start">
          <ChevronLeft size={26} color={c.primary} />
          <Text className="text-[17px] text-primary">{t('Zurück')}</Text>
        </Pressable>
        <View className="pb-2">
          <Header title={title} />
        </View>
        {children}
      </ScrollView>
    </KeyboardSafe>
  )
}
