import { router } from 'expo-router'
import { CircleCheck, Plus, ShoppingBasket, Snowflake } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { recipePortion } from '@shared/nutrition.ts'
import type { MealSlot, PlanEntry } from '@shared/types.ts'
import { DishTile } from '@/components/Dish'
import { Emoji } from '@/components/Emoji'
import { QuickBar } from '@/components/QuickBar'
import { Chip, IconButton, Screen, SectionHeader, Segmented } from '@/components/ui'
import { recipeEmoji } from '@/data/art'
import { dialog } from '@/lib/dialog'
import { addDays, dayKey, shortDay, slotNames, today } from '@/lib/days'
import { kcal, number } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useApp, useFoods, useRecipes, useRows } from '@/store'
import { useThemeColors } from '@/theme/colors'
import { t } from '@/lib/i18n'

/** Monday of the week that contains the day. */
function monday(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  return dayKey(new Date(y, m - 1, d - ((date.getDay() + 6) % 7)))
}

export default function Plan() {
  const [week, setWeek] = useState<'diese' | 'naechste'>('diese')
  const start = addDays(monday(today()), week === 'diese' ? 0 : 7)
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i))
  const plan = useRows('plan').filter((p) => p.day >= days[0] && p.day <= days[6])
  const recipes = useRecipes()
  const soon = [...recipes.values()].filter((r) => r.favorite || !r.cookedAt).slice(0, 8)
  const { date: from } = shortDay(days[0])
  const { date: to } = shortDay(days[6])
  // Today and the days ahead first, the days already gone at the bottom.
  const ahead = days.filter((d) => d >= today())
  const gone = days.filter((d) => d < today())

  return (
    <Screen
      subtitle={`${week === 'diese' ? t('Diese Woche') : t('Nächste Woche')} · ${t('{from} bis {to}', { from, to })}`}
      title={t('Plan')}
      trailing={<IconButton icon={ShoppingBasket} label={t('Woche auf die Liste')} onPress={() => router.push({ pathname: '/plan/to-list', params: { from: days[0], to: days[6] } })} />}
      footer={<QuickBar />}
      sticky={
        <Segmented
          options={[
            { value: 'diese', label: t('Diese Woche') },
            { value: 'naechste', label: t('Nächste Woche') },
          ]}
          value={week}
          onChange={setWeek}
        />
      }
    >
      {soon.length ? (
        <View className="flex-row items-center gap-2">
          <Text className="text-[13px] font-semibold text-ink-2">{t('Bald kochen')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
            {soon.map((r) => (
              <Chip key={r.id} label={r.name} onPress={() => router.push({ pathname: '/plan/when', params: { recipeId: r.id } })} />
            ))}
          </ScrollView>
        </View>
      ) : null}
      {ahead.map((day) => (
        <DayCard key={day} day={day} entries={plan.filter((p) => p.day === day)} />
      ))}
      {gone.length ? <SectionHeader title={t('Schon vorbei')} count={gone.length} /> : null}
      {gone.map((day) => (
        <DayCard key={day} day={day} entries={plan.filter((p) => p.day === day)} />
      ))}
    </Screen>
  )
}

const DEFAULT_SLOTS: MealSlot[] = ['mittag', 'abend']

function DayCard({ day, entries }: { day: string; entries: PlanEntry[] }) {
  const c = useThemeColors()
  const foods = useFoods()
  const recipes = useRecipes()
  const isToday = day === today()
  const past = day < today()
  const { weekday, date } = shortDay(day)
  const slots = (['fruehstueck', 'mittag', 'abend', 'snack'] as MealSlot[]).filter((s) => DEFAULT_SLOTS.includes(s) || entries.some((e) => e.slot === s))
  const total = entries.reduce((sum, e) => {
    const recipe = recipes.get(e.recipeId)
    return recipe ? sum + recipePortion(recipe, foods).kcal : sum
  }, 0)

  return (
    <View className={cn('gap-2 rounded-card bg-surface p-3', isToday && 'border-2 border-primary', past && 'opacity-55')}>
      <View className="flex-row items-center gap-2 px-1">
        <Text className="text-[20px] font-bold text-ink">{weekday}</Text>
        <Text className="flex-1 text-[13px] text-ink-2">{date}</Text>
        {isToday ? (
          <View className="flex-row items-center gap-1 rounded-chip bg-primary-soft px-2 py-0.5">
            <CircleCheck size={13} color={c.primary} />
            <Text className="text-[13px] font-semibold text-primary">{t('Heute')}</Text>
          </View>
        ) : null}
      </View>
      {slots.map((slot) => {
        const entry = entries.find((e) => e.slot === slot)
        const recipe = entry && recipes.get(entry.recipeId)
        if (!entry || !recipe)
          return (
            <Pressable
              key={slot}
              onPress={() => router.push({ pathname: '/plan/pick', params: { day, slot } })}
              accessibilityRole="button"
              className="h-14 flex-row items-center gap-3 rounded-tile border border-dashed border-line px-3 active:opacity-70"
            >
              <SlotLabel slot={slot} muted />
              <Plus size={18} color={c.primary} />
              <Text className="text-[17px] text-primary">{t('Rezept wählen')}</Text>
            </Pressable>
          )
        return (
          <Pressable
            key={slot}
            onPress={() => router.push(`/recipe/${recipe.id}`)}
            onLongPress={() => entryMenu(entry, recipe.name)}
            className={cn('min-h-14 flex-row items-center gap-3 rounded-tile px-3 py-2 active:opacity-80', recipe.category === 'prep' ? 'bg-prep-soft' : 'bg-surface-2')}
          >
            <SlotLabel slot={slot} />
            {recipe.image ? <DishTile recipe={recipe} size={36} /> : <Emoji name={recipeEmoji(recipe)} size={28} />}
            <View className="flex-1">
              <Text className="text-[15px] font-semibold text-ink" numberOfLines={2}>
                {recipe.name}
              </Text>
              <Text className="text-[13px] text-ink-2">
                {t('{n} Portionen', { n: number(entry.portions, 2) })} · {kcal(recipePortion(recipe, foods).kcal)}
              </Text>
            </View>
            {recipe.freezable ? <Snowflake size={18} color={c.prep} /> : null}
          </Pressable>
        )
      })}
      {total > 0 ? <Text className="px-1 text-[13px] text-ink-2">{t('Geplant: {kcal} pro Person', { kcal: kcal(total) })}</Text> : null}
    </View>
  )
}

/** Fixed width so the recipes line up; wide and small enough for t('Frühstück') in one piece. */
function SlotLabel({ slot, muted }: { slot: MealSlot; muted?: boolean }) {
  return (
    <Text className={cn('w-[78px] text-[11px] font-bold uppercase tracking-wide', muted ? 'text-ink-3' : 'text-ink-2')} numberOfLines={1}>
      {slotNames[slot]}
    </Text>
  )
}

function entryMenu(entry: PlanEntry, name: string) {
  const { put, remove } = useApp.getState()
  dialog(name, undefined, [
    { text: t('Eine Portion mehr'), onPress: () => put('plan', { ...entry, portions: entry.portions + 1 }) },
    { text: t('Eine Portion weniger'), onPress: () => put('plan', { ...entry, portions: Math.max(1, entry.portions - 1) }) },
    { text: t('Aus dem Plan nehmen'), style: 'destructive', onPress: () => remove('plan', entry.id) },
    { text: t('Abbrechen'), style: 'cancel' },
  ])
}
