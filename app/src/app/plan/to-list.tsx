import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Check, Circle } from 'lucide-react-native'
import { Button, EmptyState, Group, ListRow, Sheet, SheetHeader } from '@/components/ui'
import { planToList } from '@/lib/actions'
import { relativeDay, slotNames, today } from '@/lib/days'
import { useFoods, useRecipes, useRows } from '@/store'
import { useThemeColors } from '@/theme/colors'
import { t } from '@/lib/i18n'

/** Woche auf die Liste: choose which planned meals (from today on) send their ingredients to the list. */
export default function WeekToList() {
  const c = useThemeColors()
  const { from, to } = useLocalSearchParams<{ from: string; to: string }>()
  const start = from > today() ? from : today()
  const entries = useRows('plan')
    .filter((p) => p.day >= start && p.day <= to)
    .sort((a, b) => a.day.localeCompare(b.day))
  const recipes = useRecipes()
  const foods = useFoods()
  const [skip, setSkip] = useState<string[]>([])
  const chosen = entries.filter((e) => !skip.includes(e.id))
  const [added, setAdded] = useState<number | null>(null)

  if (added !== null)
    return (
      <Sheet scroll={false}>
        <EmptyState pose="basket" title={t('{n} Zutaten auf der Liste', { n: added })} text={t('Gleiche Zutaten sind zusammengefasst, die Mengen passen zu den Portionen.')} action={{ label: t('Zur Liste'), onPress: () => router.dismissTo('/liste') }} />
      </Sheet>
    )

  return (
    <Sheet>
      <SheetHeader title={t('Woche auf die Liste')} left={{ label: t('Abbrechen'), onPress: router.back }} />
      {entries.length ? (
        <>
          <Text className="px-1 text-[15px] text-ink-2">Welche Gerichte kocht ihr? Deren Zutaten kommen auf die Einkaufsliste.</Text>
          <Group>
            {entries.map((e) => {
              const on = !skip.includes(e.id)
              return (
                <ListRow
                  key={e.id}
                  title={recipes.get(e.recipeId)?.name ?? t('Rezept')}
                  sub={`${relativeDay(e.day)} · ${slotNames[e.slot]} · ${t('{n} Portionen', { n: e.portions })}`}
                  onPress={() => setSkip(on ? [...skip, e.id] : skip.filter((id) => id !== e.id))}
                  right={<Pressable>{on ? <Check size={22} color={c.primary} /> : <Circle size={22} color={c.ink3} />}</Pressable>}
                />
              )
            })}
          </Group>
          <View className="pt-2">
            <Button label={`${chosen.length} Gerichte auf die Liste`} disabled={!chosen.length} onPress={() => setAdded(planToList(chosen, recipes, foods))} />
          </View>
        </>
      ) : (
        <EmptyState pose="sleepy" title={t('Nichts mehr geplant')} text={t('Plant zuerst ein paar Gerichte für die Woche.')} />
      )}
    </Sheet>
  )
}
