import { Platform } from 'react-native'
import { deleteRecordsByUuids, getSdkStatus, initialize, insertRecords, readRecords, requestPermission, SdkAvailabilityStatus } from 'react-native-health-connect'
import type { LogEntry, MealSlot } from '@shared/types.ts'

/** Name of the platform's health app. */
export const healthName = Platform.OS === 'ios' ? 'Apple Health' : 'Health Connect'

const MEAL_TYPE: Record<MealSlot, number> = { fruehstueck: 1, mittag: 2, abend: 3, snack: 4 }

async function ready() {
  if (Platform.OS !== 'android') return false
  if ((await getSdkStatus()) !== SdkAvailabilityStatus.SDK_AVAILABLE) return false
  return initialize()
}

/** Asks for permission to write nutrition and read active calories. True when writing is allowed. */
export async function connectHealth() {
  try {
    if (!(await ready())) return false
    const granted = await requestPermission([
      { accessType: 'write', recordType: 'Nutrition' },
      { accessType: 'read', recordType: 'ActiveCaloriesBurned' },
    ])
    return granted.some((p) => 'recordType' in p && p.recordType === 'Nutrition' && p.accessType === 'write')
  } catch {
    return false
  }
}

/** Writes a diary entry as a nutrition record. Our entry id is the client id, so it can be removed again. */
export async function writeMeal(entry: LogEntry) {
  if (!(await ready())) return
  const start = new Date()
  start.setSeconds(0, 0)
  const end = new Date(start.getTime() + 60_000)
  await insertRecords([
    {
      recordType: 'Nutrition',
      startTime: start.toISOString(),
      endTime: end.toISOString(),
      name: entry.name,
      mealType: MEAL_TYPE[entry.slot],
      energy: { value: entry.kcal, unit: 'kilocalories' },
      protein: { value: entry.protein, unit: 'grams' },
      totalCarbohydrate: { value: entry.carbs, unit: 'grams' },
      totalFat: { value: entry.fat, unit: 'grams' },
      metadata: { clientRecordId: entry.id, recordingMethod: 2 },
    },
  ])
}

export async function deleteMeal(id: string) {
  if (!(await ready())) return
  await deleteRecordsByUuids('Nutrition', [], [id])
}

/** Active kcal burned today, or null without permission. */
export async function activeKcalToday() {
  try {
    if (!(await ready())) return null
    const start = new Date()
    start.setHours(0, 0, 0, 0)
    const { records } = await readRecords('ActiveCaloriesBurned', { timeRangeFilter: { operator: 'between', startTime: start.toISOString(), endTime: new Date().toISOString() } })
    return Math.round(records.reduce((sum, r) => sum + r.energy.inKilocalories, 0))
  } catch {
    return null
  }
}
