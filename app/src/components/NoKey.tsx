import { router } from 'expo-router'
import { Text } from 'react-native'
import { Bunny } from './Bunny'
import { Button, Sheet } from './ui'
import { t } from '@/lib/i18n'

/** Shown instead of an AI feature while no key is stored on this phone. */
export function NoKey({ what }: { what: string }) {
  return (
    <Sheet>
      <Bunny pose="buddy" size={130} />
      <Text className="text-center text-[22px] font-bold text-ink">{t('{what} braucht einen KI-Schlüssel', { what })}</Text>
      <Text className="text-center text-[15px] text-ink-2">
        {t('Hinterlege deinen eigenen OpenAI-Schlüssel. Er bleibt auf diesem Handy und wird nur für deine Anfragen verwendet.')}
      </Text>
      <Button label={t('Schlüssel hinterlegen')} onPress={() => router.replace('/settings/ai')} />
      <Button label={t('Später')} variant="plain" onPress={router.back} />
    </Sheet>
  )
}
