import type { Food } from '@shared/types.ts'

/**
 * Hands a food from the scanner or the "Eigenes Produkt" sheet back to the screen that opened it
 * (e.g. the ingredient list of a recipe).
 */
let waiting: ((food: Food | null) => void) | null = null

export function waitForFood(): Promise<Food | null> {
  waiting?.(null)
  return new Promise((resolve) => (waiting = resolve))
}

export function deliverFood(food: Food | null) {
  const resolve = waiting
  waiting = null
  resolve?.(food)
}

export const isWaitingForFood = () => waiting !== null
