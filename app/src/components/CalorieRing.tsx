import { Text, View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import { number } from '@/lib/format'
import { useThemeColors } from '@/theme/colors'
import { t } from '@/lib/i18n'

/** Ring with the kcal left for today. Goes red-orange past the goal. */
export function CalorieRing({ eaten, goal, size = 140 }: { eaten: number; goal: number; size?: number }) {
  const c = useThemeColors()
  const stroke = 14
  const r = (size - stroke) / 2
  const length = 2 * Math.PI * r
  const share = Math.min(eaten / Math.max(goal, 1), 1)
  const left = goal - eaten
  return (
    <View style={{ width: size, height: size }} accessible accessibilityLabel={`${number(Math.abs(left))} kcal ${left >= 0 ? t('übrig') : t('drüber')}`}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.surface2} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={left < 0 ? c.danger : c.accent}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${length * share} ${length}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View className="absolute inset-0 items-center justify-center">
        <Text className="text-[30px] font-bold text-ink">{number(Math.abs(left))}</Text>
        <Text className="text-[13px] text-ink-2">kcal {left >= 0 ? t('übrig') : t('drüber')}</Text>
      </View>
    </View>
  )
}

export function MacroBar({ label, value, goal, color }: { label: string; value: number; goal: number; color: string }) {
  return (
    <View className="gap-1">
      <View className="flex-row justify-between">
        <Text className="text-[13px] font-semibold text-ink">{label}</Text>
        <Text className="text-[13px] text-ink-2">
          {Math.round(value)} / {goal} g
        </Text>
      </View>
      <View className="h-1.5 overflow-hidden rounded-full bg-surface-2">
        <View className="h-full rounded-full" style={{ width: `${Math.min(value / Math.max(goal, 1), 1) * 100}%`, backgroundColor: color }} />
      </View>
    </View>
  )
}
