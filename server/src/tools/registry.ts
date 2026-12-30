import { z } from 'zod'
import { DEPARTMENTS } from '../../../shared/aisles.ts'
import type { Db } from '../db.ts'
import type { Net } from '../net.ts'

/**
 * Tools on the household's data: what the app can do, as functions an AI agent can call.
 * Independent of MCP (mcp.ts serves them), so Buddy can use the same ones later.
 */

export type ToolContext = {
  db: Db
  userId: string
  /** Public address of this server, for image links. */
  publicUrl: string
  /** Today in the person's time zone (the server assumes Austria). */
  today: () => string
  net?: Net
}

export type ToolDef<S extends z.ZodObject = z.ZodObject> = {
  name: string
  title: string
  description: string
  input: S
  /** Only reads. */
  readOnly?: boolean
  /** Deletes or replaces data the person may want to keep. */
  destructive?: boolean
  /** Calling it twice with the same input does nothing more. */
  idempotent?: boolean
  /** Talks to services outside Bunny Basket (Chefkoch, Open Food Facts, recipe sites). */
  openWorld?: boolean
  run: (input: z.infer<S>, ctx: ToolContext) => unknown
}

export const tool = <S extends z.ZodObject>(def: ToolDef<S>) => def as unknown as ToolDef

/** A mistake the agent can fix: the message says what was wrong and what to do instead. */
export class ToolError extends Error {}

export function notFound(what: string, id: string, hint: string): never {
  throw new ToolError(`${what} "${id}" not found. ${hint}`)
}

// Inputs shared by several tools

const isRealDay = (day: string) => {
  const date = new Date(`${day}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day)
}

export const id = z.string().trim().min(1).max(80)
export const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD').refine(isRealDay, 'Not a real date')
export const slot = z.enum(['fruehstueck', 'mittag', 'abend', 'snack']).describe('Meal: fruehstueck (breakfast), mittag (lunch), abend (dinner), snack')
export const department = z.enum(DEPARTMENTS as [string, ...string[]]).describe('Supermarket department')
export const grams = z.number().positive().max(10_000).describe('Grams (ml for liquids)')
export const portions = z.number().positive().max(50)
export const nutrients = {
  kcal: z.number().min(0).max(10_000),
  protein: z.number().min(0).max(1000),
  carbs: z.number().min(0).max(1000),
  fat: z.number().min(0).max(1000),
}
export const per100 = z.object(nutrients).describe('Nutrients per 100 g (or 100 ml)')

/** An ingredient: a known food id with grams, or a line like "200 g Mehl" that is matched to a food (unknown ones become own foods). */
export const ingredient = z.union([
  z.string().trim().min(1).max(200),
  z.object({ foodId: id, grams: z.number().min(0).max(10_000).describe('0 = amount open'), text: z.string().max(200).optional() }),
])
