import { z } from 'zod'
import { prefsFrom, type PrefName, type PrefRecord } from '../../../shared/prefs.ts'
import { connected } from '../aiKeys.ts'
import { put, rows } from '../records.ts'
import { ToolError, tool, type ToolContext } from './registry.ts'

/**
 * The person's app preferences, personal and synced to all their devices. Whether AI is connected and with which
 * provider can be read, never the key; keys, providers and addresses can only be changed in the app.
 */

const view = (ctx: ToolContext) => {
  const { appearance, bunnyMoments, nudges, reminders, photoMode } = prefsFrom(rows<PrefRecord>(ctx.db, ctx.userId, 'setting'))
  return { appearance, bunnyMoments, nudges, reminders, photoMode, ai: { buddy: connected(ctx.db, ctx.userId, 'buddy'), photos: connected(ctx.db, ctx.userId, 'photos') } }
}

const changes = z.strictObject({
  appearance: z.enum(['system', 'light', 'dark']).optional().describe('system follows the phone'),
  bunnyMoments: z.enum(['aus', 'leise', 'viel']).optional().describe('Bunny moments in the app: aus (off), leise (now and then), viel (often)'),
  nudges: z.boolean().optional().describe('Hints when a meal was not logged'),
  reminders: z.boolean().optional().describe('Reminders for cooking, shopping and the week plan. Each phone asks for its own permission'),
  photoMode: z.enum(['device', 'same', 'api']).optional().describe("Who reads photos: device (the phone itself), same (Buddy's model), api (an own photo model set up in the app)"),
})

export const settingsTools = [
  tool({
    name: 'get_settings',
    title: 'Read app settings',
    description: "The person's app preferences (appearance, bunny moments, hints, reminders, who reads photos) and whether an AI key is saved for Buddy and for photos, with the provider. Personal, the same on all their phones.",
    input: z.object({}),
    readOnly: true,
    run: (_, ctx) => view(ctx),
  }),
  tool({
    name: 'update_settings',
    title: 'Change app settings',
    description: 'Changes the preferences you give, the rest stays. Reaches all of the person\'s phones with the next sync. AI keys, providers and addresses can only be changed in the app.',
    input: changes,
    idempotent: true,
    run: (input, ctx) => {
      const given = Object.entries(input).filter(([, value]) => value !== undefined) as [PrefName, unknown][]
      if (!given.length) throw new ToolError('Give at least one setting to change.')
      put(ctx.db, ctx.userId, 'setting', given.map(([id, value]) => ({ id, value })))
      return view(ctx)
    },
  }),
]
