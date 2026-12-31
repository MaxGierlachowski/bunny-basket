import { router, useFocusEffect } from 'expo-router'
import { Activity, Trash2 } from 'lucide-react-native'
import { useCallback, useEffect, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { add, macroGrams, recipePortion, zero } from '@shared/nutrition.ts'
import type { LogEntry, PlanEntry } from '@shared/types.ts'
import { Bunny } from '@/components/Bunny'
import { CalorieRing, MacroBar } from '@/components/CalorieRing'
import { DiscoverSlider } from '@/components/Discover'
import { DishTile, Overline } from '@/components/Dish'
import { QuickBar } from '@/components/QuickBar'
import { Button, Card, Group, ListRow, Screen, SectionHeader } from '@/components/ui'
import { logRecipe, undoLog } from '@/lib/actions'
import { dialog } from '@/lib/dialog'
import { useDisplayName } from '@/lib/auth'
import { longDate, SLOTS, slotNames, slotNow, today } from '@/lib/days'
import { kcal, number } from '@/lib/format'
import { activeKcalToday } from '@/lib/health'
import { useFoods, useProfile, useRecipes, useRows } from '@/store'
import { setPref, usePref } from '@/store/prefs'
import { useSettings } from '@/store/settings'
import { useUnreadReply } from '@/lib/support'
import { useThemeColors } from '@/theme/colors'
import { t } from '@/lib/i18n'

const SOURCE: Record<LogEntry['source'], string> = { produkt: t('Produkt'), rezept: t('Rezept'), mahlzeit: t('Mahlzeit'), schaetzung: t('Schätzung') }

export default function Today() {
  const c = useThemeColors()
  const day = today()
  const profile = useProfile()
  const name = useDisplayName()
  const unread = useUnreadReply()
  const foods = useFoods()
  const recipes = useRecipes()
  const health = useSettings((s) => s.health)
  const log = useRows('log').filter((e) => e.day === day)
  const plan = useRows('plan').filter((p) => p.day === day)
  const [active, setActive] = useState<number | null>(null)

  useFocusEffect(
    useCallback(() => {
      if (health) activeKcalToday().then(setActive)
    }, [health]),
  )

  const eaten = log.reduce((sum, e) => add(sum, e), zero)
  const goal = profile.goalKcal + (active ?? 0)
  const targets = macroGrams(goal, profile.macros)
  const planned = plan.filter((p) => !log.some((e) => e.refId === p.recipeId && e.slot === p.slot))
  const plannedKcal = planned.reduce((sum, p) => {
    const recipe = recipes.get(p.recipeId)
    return recipe ? sum + recipePortion(recipe, foods).kcal : sum
  }, 0)

  // A small bunny moment once a day when the goal is (about) reached.
  const moments = usePref('bunnyMoments')
  const goalShown = usePref('goalShown')
  const reached = eaten.kcal >= goal * 0.9
  useEffect(() => {
    if (!reached || moments === 'aus' || goalShown === day) return
    setPref('goalShown', day)
    router.push('/goal-reached')
  }, [reached, moments, goalShown, day])

  // Forgot to log? After lunch time with nothing logged for lunch (or breakfast in the morning).
  const missing = SLOTS.slice(0, SLOTS.indexOf(slotNow())).find((slot) => slot !== 'snack' && !log.some((e) => e.slot === slot))

  return (
    <Screen
      subtitle={longDate(day)}
      title={t('Heute')}
      trailing={
        <Pressable onPress={() => router.push('/settings')} accessibilityLabel={unread ? t('Einstellungen, neue Antwort vom Team') : t('Einstellungen')} className="size-10 items-center justify-center rounded-full" style={{ backgroundColor: c.personBlue }}>
          <Text className="text-[17px] font-bold text-white">{(name || '?').slice(0, 1).toUpperCase()}</Text>
          {unread ? <View className="absolute -right-0.5 -top-0.5 size-3.5 rounded-full border-2 border-ground bg-accent" /> : null}
        </Pressable>
      }
      footer={<QuickBar />}
    >
      <Card className="flex-row items-center gap-4">
        <CalorieRing eaten={eaten.kcal} goal={goal} size={130} />
        <View className="flex-1 gap-2">
          <View>
            <Text className="text-[15px] font-bold text-ink">
              {t('{eaten} von {goal} kcal', { eaten: number(eaten.kcal), goal: number(goal) })}
            </Text>
            <Text className="text-[13px] text-ink-2">
              {plannedKcal ? t('{kcal} noch eingeplant', { kcal: kcal(plannedKcal) }) : log.length ? t('Nichts mehr eingeplant') : t('Noch nichts gegessen')}
            </Text>
          </View>
          <MacroBar label={t('Eiweiß')} value={eaten.protein} goal={targets.protein} color={c.accent} />
          <MacroBar label={t('Kohlenhydr.')} value={eaten.carbs} goal={targets.carbs} color={c.carbs} />
          <MacroBar label={t('Fett')} value={eaten.fat} goal={targets.fat} color={c.fat} />
        </View>
      </Card>

      {active ? (
        <View className="flex-row items-center gap-2 px-1">
          <Activity size={16} color={c.primary} />
          <Text className="text-[13px] text-ink-2">+{number(active)} kcal durch Bewegung (Health Connect)</Text>
        </View>
      ) : null}

      {missing ? (
        <Card className="flex-row items-center gap-3 bg-primary-soft">
          <Bunny pose="sleepy" size={48} />
          <View className="flex-1">
            <Text className="text-[15px] font-semibold text-ink">{t('{slot} vergessen?', { slot: slotNames[missing] })}</Text>
            <Text className="text-[13px] text-ink-2">{t('Trag es schnell nach, dann stimmt die Bilanz.')}</Text>
          </View>
          <Button label={t('Nachtragen')} small onPress={() => router.push({ pathname: '/log', params: { slot: missing } })} />
        </Card>
      ) : null}

      {[...plan]
        .sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot))
        .map((entry) => (
          <PlannedMeal key={entry.id} entry={entry} logged={log.find((e) => e.refId === entry.recipeId && e.slot === entry.slot)} />
        ))}


      {log.length ? (
        <>
          <SectionHeader title={t('Gegessen')} count={kcal(eaten.kcal)} />
          <Group>
            {log.map((entry) => (
              <ListRow
                key={entry.id}
                title={entry.name}
                sub={`${slotNames[entry.slot]} · ${SOURCE[entry.source]}`}
                value={kcal(entry.kcal)}
                onLongPress={() =>
                  dialog(entry.name, t('Eintrag löschen?'), [
                    { text: t('Abbrechen'), style: 'cancel' },
                    { text: t('Löschen'), style: 'destructive', onPress: () => undoLog(entry.id) },
                  ])
                }
                right={
                  <Pressable onPress={() => undoLog(entry.id)} accessibilityLabel={`${entry.name} löschen`} hitSlop={8}>
                    <Trash2 size={16} color={c.ink3} />
                  </Pressable>
                }
              />
            ))}
          </Group>
        </>
      ) : null}

      <DiscoverSlider />
    </Screen>
  )
}

function PlannedMeal({ entry, logged }: { entry: PlanEntry; logged?: LogEntry }) {
  const foods = useFoods()
  const recipe = useRecipes().get(entry.recipeId)
  if (!recipe) return null
  const portion = recipePortion(recipe, foods)
  return (
    <Card className="flex-row gap-4" onPress={() => router.push(`/recipe/${recipe.id}`)}>
      <DishTile recipe={recipe} />
      <View className="flex-1 gap-0.5">
        <Overline>{slotNames[entry.slot]}</Overline>
        <Text className="text-[17px] font-bold text-ink" numberOfLines={2}>
          {recipe.name}
        </Text>
        <Text className="text-[13px] text-ink-2">
          {t('{kcal} · deine Portion 1 · {n} geplant', { kcal: kcal(portion.kcal), n: number(entry.portions, 1) })}
        </Text>
        {logged ? (
          <Pressable onPress={() => undoLog(logged.id)} hitSlop={6} className="pt-2">
            <Text className="text-[13px] font-semibold text-primary">{t('Für dich geloggt · Rückgängig')}</Text>
          </Pressable>
        ) : (
          <View className="flex-row gap-2 pt-2">
            <Button label={t('Gegessen')} small onPress={() => logRecipe(recipe, foods, 1, entry.slot, entry.day)} />
            <Button label={t('Kochen')} small variant="soft" onPress={() => router.push({ pathname: '/cook/[id]', params: { id: recipe.id, portions: String(entry.portions) } })} />
          </View>
        )}
      </View>
    </Card>
  )
}
