import { router } from 'expo-router'
import { useState } from 'react'
import { Text } from 'react-native'
import type { AiUse } from '@shared/buddy.ts'
import { KEY_QUESTION, uploadWithFeedback, useConnection, useLocalKey } from '@/lib/account'
import { Bunny } from './Bunny'
import { Button, Sheet } from './ui'
import { t } from '@/lib/i18n'

/** Shown instead of an AI feature while the account has no usable key. */
export function NoKey({ what, use = 'buddy' }: { what: string; use?: AiUse }) {
  const connection = useConnection(use)
  const local = useLocalKey(use)
  const [busy, setBusy] = useState(false)

  // A key of an older version is still only on this phone: it has to be saved with the account first.
  if (local) {
    return (
      <Sheet>
        <Bunny pose="buddy" size={130} />
        <Text className="text-center text-[22px] font-bold text-ink">{t('Schlüssel erst im Konto speichern')}</Text>
        <Text className="text-center text-[15px] text-ink-2">{KEY_QUESTION.body}</Text>
        <Button
          label={t('Schlüssel im Konto speichern')}
          loading={busy}
          onPress={async () => {
            setBusy(true)
            await uploadWithFeedback()
            setBusy(false)
          }}
        />
        <Button label={t('Später')} variant="plain" onPress={router.back} />
      </Sheet>
    )
  }

  return (
    <Sheet>
      <Bunny pose="buddy" size={130} />
      <Text className="text-center text-[22px] font-bold text-ink">{connection ? t('Schlüssel bitte neu eingeben') : t('{what} braucht einen KI-Schlüssel', { what })}</Text>
      <Text className="text-center text-[15px] text-ink-2">
        {connection
          ? t('Der gespeicherte Schlüssel lässt sich nicht mehr lesen. Gib ihn unter Buddy und KI neu ein.')
          : t('Hinterlege deinen eigenen Schlüssel, zum Beispiel von OpenAI. Er wird verschlüsselt mit deinem Konto gespeichert und nur für deine Anfragen verwendet.')}
      </Text>
      <Button label={connection ? t('Schlüssel neu eingeben') : t('Schlüssel hinterlegen')} onPress={() => router.replace('/settings/ai')} />
      <Button label={t('Später')} variant="plain" onPress={router.back} />
    </Sheet>
  )
}
