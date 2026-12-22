import { router } from 'expo-router'
import { Text } from 'react-native'
import { add, zero } from '@shared/nutrition.ts'
import { Bunny } from '@/components/Bunny'
import { Button, Sheet } from '@/components/ui'
import { today } from '@/lib/days'
import { number } from '@/lib/format'
import { useProfile, useRows } from '@/store'
import { t } from '@/lib/i18n'

/** Hasen Moment: the day's goal is reached. Friendly, never judging. */
export default function GoalReached() {
  const day = today()
  const eaten = useRows('log').filter((e) => e.day === day).reduce((sum, e) => add(sum, e), zero)
  const goal = useProfile().goalKcal
  return (
    <Sheet>
      <Bunny pose="celebrating" size={150} />
      <Text className="text-center text-[26px] font-bold text-ink">{t('Tagesziel geschafft!')}</Text>
      <Text className="text-center text-[17px] text-ink-2">
        {t('{eaten} von {goal} kcal. Schön gemacht, gönn dir einen ruhigen Abend.', { eaten: number(eaten.kcal), goal: number(goal) })}
      </Text>
      <Button label={t('Danke, Hase!')} onPress={router.back} />
    </Sheet>
  )
}
