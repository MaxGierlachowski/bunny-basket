import { useKeepAwake } from 'expo-keep-awake'
import { router, useLocalSearchParams } from 'expo-router'
import { ChevronLeft, ChevronRight, Timer, X } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Bunny } from '@/components/Bunny'
import { Button, IconButton } from '@/components/ui'
import { markCooked } from '@/lib/actions'
import { grams } from '@/lib/format'
import { useFoods, useRecipes } from '@/store'
import { useThemeColors } from '@/theme/colors'
import { t } from '@/lib/i18n'

/** Kochmodus: one big step at a time, screen stays on, timers from "20 Minuten" in the text. */
export default function CookMode() {
  useKeepAwake()
  const c = useThemeColors()
  const insets = useSafeAreaInsets()
  const { id, portions } = useLocalSearchParams<{ id: string; portions?: string }>()
  const recipe = useRecipes().get(id)
  const foods = useFoods()
  const [step, setStep] = useState(-1)
  const [timer, setTimer] = useState<number | null>(null)

  useEffect(() => {
    if (timer === null || timer <= 0) return
    const t = setTimeout(() => setTimer(timer - 1), 1000)
    return () => clearTimeout(t)
  }, [timer])

  if (!recipe) return null
  const count = Number(portions) || recipe.servings
  const factor = count / recipe.servings
  const steps = recipe.steps.length ? recipe.steps : [t('Alle Zutaten vorbereiten und nach Gefühl kochen.')]
  const text = step >= 0 ? steps[step] : ''
  const minutes = Number(/(\d+)\s*(Min|Minuten)/i.exec(text)?.[1] ?? 0)
  const last = step === steps.length - 1

  const done = () => {
    markCooked(recipe)
    router.replace({ pathname: '/cook/done', params: { id: recipe.id, portions: String(count) } })
  }

  return (
    <View className="flex-1 bg-ground px-4" style={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }}>
      <View className="flex-row items-center gap-3">
        <IconButton icon={X} label={t('Kochmodus beenden')} onPress={router.back} />
        <Text className="flex-1 text-[17px] font-semibold text-ink" numberOfLines={1}>
          {recipe.name}
        </Text>
        <Text className="text-[15px] text-ink-2">{step < 0 ? t('Zutaten') : `${step + 1} / ${steps.length}`}</Text>
      </View>
      <View className="my-4 h-1 flex-row gap-1">
        {steps.map((_, i) => (
          <View key={i} className={`flex-1 rounded-full ${i <= step ? 'bg-primary' : 'bg-line'}`} />
        ))}
      </View>
      <ScrollView className="flex-1" contentContainerClassName="gap-4 py-4">
        {step < 0 ? (
          <>
            <View className="items-center">
              <Bunny pose="chef" size={120} />
            </View>
            <Text className="text-[28px] font-bold text-ink">{t('Erst alles bereitlegen')}</Text>
            {recipe.ingredients.map((i) => (
              <View key={i.foodId} className="flex-row justify-between border-b border-line py-2">
                <Text className="text-[20px] text-ink">{foods.get(i.foodId)?.name}</Text>
                <Text className="text-[20px] text-ink-2">{grams(Math.round(i.grams * factor)) || t('Menge offen')}</Text>
              </View>
            ))}
          </>
        ) : (
          <Text className="text-[30px] font-semibold leading-10 text-ink">{text}</Text>
        )}
        {minutes ? (
          <Pressable onPress={() => setTimer(timer ? null : minutes * 60)} className="flex-row items-center gap-3 self-start rounded-chip bg-accent-soft px-4 py-3">
            <Timer size={22} color={c.accent} />
            <Text className="text-[20px] font-bold text-ink">{timer ? `${Math.floor(timer / 60)}:${String(timer % 60).padStart(2, '0')}` : `${minutes} Min Timer`}</Text>
          </Pressable>
        ) : null}
        {timer === 0 ? <Text className="text-[20px] font-bold text-accent">{t('Zeit ist um!')}</Text> : null}
      </ScrollView>
      <View className="flex-row gap-3">
        {step >= 0 ? (
          <Pressable onPress={() => setStep(step - 1)} accessibilityLabel={t('Zurück')} className="h-[56px] w-[56px] items-center justify-center rounded-button bg-surface">
            <ChevronLeft size={24} color={c.ink} />
          </Pressable>
        ) : null}
        {last ? (
          <Button label={t('Fertig gekocht')} className="h-[56px] flex-1" onPress={done} />
        ) : (
          <Pressable onPress={() => setStep(step + 1)} className="h-[56px] flex-1 flex-row items-center justify-center gap-2 rounded-button bg-primary active:opacity-80">
            <Text className="text-[17px] font-semibold text-on-primary">{step < 0 ? t('Los geht’s') : t('Weiter')}</Text>
            <ChevronRight size={20} color={c.onPrimary} />
          </Pressable>
        )}
      </View>
    </View>
  )
}
