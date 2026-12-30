import { z } from 'zod'
import { DEPARTMENTS, STORES, type StoreId } from '../../../shared/aisles.ts'
import { goalFor, macroGrams } from '../../../shared/nutrition.ts'
import type { Department, Profile } from '../../../shared/types.ts'
import { createInvite, members, setName } from '../households.ts'
import { put } from '../records.ts'
import { householdOf } from './common.ts'
import { profileOf } from './diary.ts'
import { household } from './list.ts'
import { ToolError, department, tool } from './registry.ts'

const STORE_IDS = Object.keys(STORES) as [StoreId, ...StoreId[]]

const profileView = (p: Profile) => ({ name: p.name, goalKcal: p.goalKcal, macros: p.macros, targets: macroGrams(p.goalKcal, p.macros), body: p.body ?? null })

const body = z.object({
  heightCm: z.number().int().min(120).max(220),
  weightKg: z.number().min(35).max(250),
  age: z.number().int().min(14).max(100),
  sex: z.enum(['w', 'm']),
  activity: z.enum(['wenig', 'leicht', 'mittel', 'sehr']).describe('wenig (little), leicht (light), mittel (moderate), sehr (very active)'),
  aim: z.enum(['abnehmen', 'halten', 'zunehmen']).describe('abnehmen (lose), halten (keep), zunehmen (gain)'),
})

export const householdTools = [
  tool({
    name: 'get_profile',
    title: 'Read profile and goal',
    description: "The person's name, daily kcal goal, macro split (percent of kcal), macro targets in grams and, if given, body data. Personal, not shared with the household.",
    input: z.object({}),
    readOnly: true,
    run: (_, ctx) => profileView(profileOf(ctx)),
  }),
  tool({
    name: 'update_profile',
    title: 'Change profile and goal',
    description: 'Changes what you give, the rest stays. body computes the kcal goal (Mifflin St Jeor, as in the app); a goalKcal set by hand replaces that and drops the body data. Macros are percent of kcal and must add up to 100.',
    input: z.object({
      name: z.string().trim().max(60).optional(),
      goalKcal: z.number().int().min(1000).max(5000).optional(),
      macros: z.object({ protein: z.number().int().min(0).max(100), carbs: z.number().int().min(0).max(100), fat: z.number().int().min(0).max(100) }).optional(),
      body: body.optional(),
    }),
    idempotent: true,
    run: ({ name, goalKcal, macros, body }, ctx) => {
      if (goalKcal !== undefined && body) throw new ToolError('Give either body (the goal is computed from it) or goalKcal, not both.')
      if (macros && macros.protein + macros.carbs + macros.fat !== 100) throw new ToolError('Macros must add up to 100 percent.')
      let profile = profileOf(ctx)
      if (name !== undefined) profile = { ...profile, name }
      if (macros) profile = { ...profile, macros }
      if (body) profile = { ...profile, body, goalKcal: goalFor(body) }
      if (goalKcal !== undefined) profile = { ...profile, goalKcal, body: undefined }
      put(ctx.db, ctx.userId, 'profile', [profile])
      if (name !== undefined) setName(ctx.db, ctx.userId, name)
      return profileView(profile)
    },
  }),
  tool({
    name: 'get_household',
    title: 'Read the household',
    description: 'Members of the household (they share recipes, plan, list and own products; diaries stay personal), the chosen supermarket and its walking order.',
    input: z.object({}),
    readOnly: true,
    run: (_, ctx) => {
      const settings = household(ctx)
      const store = STORES[settings.store as StoreId] ?? STORES.billa
      return {
        members: members(ctx.db, householdOf(ctx)).map((m) => ({ name: m.name || null, you: m.id === ctx.userId })),
        store: { id: settings.store, name: store.name },
        route: settings.route ?? store.route,
        routeLearned: !!settings.route,
        stores: STORE_IDS.map((id) => ({ id, name: STORES[id].name })),
      }
    },
  }),
  tool({
    name: 'update_household_settings',
    title: 'Change supermarket or route',
    description: 'Sets the supermarket (its preset walking order) and/or the walking order of departments. Changing the store forgets a learned order, like in the app; route null forgets it too.',
    input: z.object({ store: z.enum(STORE_IDS).optional(), route: z.array(department).min(1).max(DEPARTMENTS.length).nullable().optional() }),
    idempotent: true,
    run: ({ store, route }, ctx) => {
      if (store === undefined && route === undefined) throw new ToolError('Give store, route or both.')
      if (route && new Set(route).size !== route.length) throw new ToolError('Every department may appear only once in the route.')
      const current = household(ctx)
      const next = { id: 'settings' as const, store: store ?? current.store, route: route === null ? undefined : ((route as Department[] | undefined) ?? (store && store !== current.store ? undefined : current.route)) }
      put(ctx.db, ctx.userId, 'household', [next])
      return { store: next.store, route: next.route ?? STORES[next.store as StoreId]?.route, routeLearned: !!next.route }
    },
  }),
  tool({
    name: 'create_invite_code',
    title: 'Create an invite code',
    description: 'A code someone else enters in their app (Einstellungen → Haushalt) to join this household. Valid for 7 days. Joining moves them over and shares recipes, plan and list with them.',
    input: z.object({}),
    run: (_, ctx) => createInvite(ctx.db, householdOf(ctx)),
  }),
]
