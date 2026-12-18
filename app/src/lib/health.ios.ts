import type { LogEntry } from '@shared/types.ts'

// Apple Health needs a HealthKit module that is not part of this build yet. Everything reports "not connected".
export const healthName = 'Apple Health'
export const connectHealth = async () => false
export const writeMeal = async (_entry: LogEntry) => undefined
export const deleteMeal = async (_id: string) => undefined
export const activeKcalToday = async (): Promise<number | null> => null
