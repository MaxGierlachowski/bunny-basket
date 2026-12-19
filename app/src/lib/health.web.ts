import type { LogEntry } from '@shared/types.ts'

/** No health data in the browser (web preview). */
export const healthName = 'Health Connect'
export const connectHealth = async () => false
export const writeMeal = async (_entry: LogEntry) => undefined
export const deleteMeal = async (_id: string) => undefined
export const activeKcalToday = async () => null
