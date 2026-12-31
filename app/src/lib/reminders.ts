import * as Notifications from 'expo-notifications'
import { useEffect } from 'react'
import { Platform } from 'react-native'
import type { ListItem, PlanEntry, Recipe } from '@shared/types.ts'
import { alive, useApp } from '@/store'
import { prefs, setPref, usePref } from '@/store/prefs'
import { addDays, dayKey, slotNames, today } from './days'
import { t } from '@/lib/i18n'

/**
 * Local reminders, planned from the week plan and the list. Everything is scheduled again whenever plan,
 * list or recipes change, so a reminder never talks about a meal that is no longer planned.
 */
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
})

const CHANNEL = 'erinnerungen'

type Reminder = { at: Date; title: string; body: string }

const at = (day: string, hour: number, minute = 0) => {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d, hour, minute)
}

/** What to remind of in the next 7 days. Pure, so it is easy to test. */
export function plannedReminders(plan: PlanEntry[], recipes: Map<string, Recipe>, list: ListItem[], now = new Date()): Reminder[] {
  const reminders: Reminder[] = []
  const first = dayKey(now)
  for (let i = 0; i < 7; i++) {
    const day = addDays(first, i)
    const meals = plan.filter((p) => p.day === day && recipes.has(p.recipeId))
    const prep = meals.find((p) => recipes.get(p.recipeId)?.category === 'prep')
    if (prep) reminders.push({ at: at(day, 9), title: t('Heute wird gepreppt'), body: t('{name} für {n} Portionen. Schau, ob alles da ist.', { name: recipes.get(prep.recipeId)!.name, n: prep.portions }) })
    else if (meals.length) {
      const names = meals.map((p) => `${slotNames[p.slot]}: ${recipes.get(p.recipeId)!.name}`).join(', ')
      reminders.push({ at: at(day, 9), title: t('Heute geplant'), body: names })
    }
    // Sunday evening: the coming week.
    if (at(day, 12).getDay() === 0) {
      const next = Array.from({ length: 7 }, (_, n) => addDays(day, n + 1))
      const planned = plan.filter((p) => next.includes(p.day)).length
      reminders.push({
        at: at(day, 18),
        title: t('Die neue Woche'),
        body: planned ? t('{n} Mahlzeiten sind schon geplant. Noch die Einkaufsliste füllen?', { n: planned }) : t('Noch nichts geplant. Ein paar Minuten für den Wochenplan?'),
      })
    }
  }
  const open = list.filter((i) => !i.done)
  if (open.length) {
    const day = now.getHours() < 16 ? first : addDays(first, 1)
    reminders.push({ at: at(day, 16, 30), title: t('Einkaufen'), body: open.length === 1 ? t('1 Sache steht auf der Liste.') : t('{n} Sachen stehen auf der Liste.', { n: open.length }) })
  }
  return reminders.filter((r) => r.at > now)
}

async function schedule() {
  await Notifications.cancelAllScheduledNotificationsAsync()
  if (!prefs().reminders) return
  const { granted } = await Notifications.getPermissionsAsync()
  if (!granted) return
  const s = useApp.getState()
  const recipes = new Map(alive(s.recipe).map((r) => [r.id, r as Recipe]))
  const plan = alive(s.plan).filter((p) => p.day >= today())
  for (const r of plannedReminders(plan, recipes, alive(s.list))) {
    await Notifications.scheduleNotificationAsync({
      content: { title: r.title, body: r.body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
    })
  }
}

async function askPermission() {
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Erinnerungen', importance: 5 /* AndroidImportance.DEFAULT */ })
  return (await Notifications.requestPermissionsAsync()).granted
}

/** Turned on in the settings: asks for the permission, turns the preference on for all phones only when granted. */
export async function enableReminders() {
  if (await askPermission()) setPref('reminders', true)
  await schedule()
}

/**
 * Keeps the reminders in step with plan and list while signed in. Reminders on in the account but no decision on this
 * phone yet (new phone): asks once. A no only affects this phone, the preference stays on for the others.
 */
export function useReminders(active: boolean) {
  const plan = useApp((s) => s.plan)
  const list = useApp((s) => s.list)
  const recipe = useApp((s) => s.recipe)
  const on = usePref('reminders')

  useEffect(() => {
    if (!active || Platform.OS === 'web') return
    const timer = setTimeout(async () => {
      const { status } = await Notifications.getPermissionsAsync()
      if (on && status === 'undetermined') await askPermission()
      await schedule()
    }, 2000)
    return () => clearTimeout(timer)
  }, [active, on, plan, list, recipe])
}
