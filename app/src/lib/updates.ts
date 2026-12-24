import { createAppUpdater, useUpdatePrompt } from '@mxgi/app-kit/native'
import type { UpdateOffer } from '@mxgi/app-kit/updates'
import { useSegments } from 'expo-router'
import { useEffect } from 'react'
import { keyValue } from '@/store/storage'
import { analytics, analyticsAvailable } from './analytics'
import { UPDATES_FILE } from './config'
import { dialog, useDialog } from './dialog'
import { t } from './i18n'

/** Tells people about a newer version in the store this copy came from (docs/updates.md). */
const updater = createAppUpdater({ feedUrl: UPDATES_FILE, homeCountry: 'AT', storage: keyValue, storageKey: 'bunny-basket-updates' })

function ask(offer: UpdateOffer) {
  const restart = offer.kind === 'restart'
  const version = offer.source === 'testflight' ? `${offer.version} (${offer.build})` : offer.version
  const message = restart
    ? t('Starte Bunny Basket neu, um es fertig zu installieren.')
    : offer.source === 'play'
      ? t('Eine neue Version ist bei Google Play.')
      : t('Version {version} ist da. Mit einem Tipp geht es zum Update.', { version: version ?? '' })
  dialog(restart ? t('Update geladen') : t('Update verfügbar'), message, [
    { text: restart ? t('Neu starten') : t('Aktualisieren'), onPress: () => void updater.accept(offer) },
    { text: t('Später'), style: 'cancel' },
  ])
}

/** No open dialog or question about usage data. */
const isCalm = () => !useDialog.getState().dialog && !(analyticsAvailable && analytics.getState().consent === null)

/** Checks on start and on every return, asks only on the main tabs: never over the setup, a form, the scanner or cooking. */
export function useUpdates(signedIn: boolean) {
  const onTabs = useSegments()[0] === '(tabs)'
  const { asking } = useUpdatePrompt(updater, { enabled: signedIn, calm: onTabs, isCalm })
  useEffect(() => {
    if (!asking) return
    ask(asking)
    // From here on it is the dialog's.
    updater.dismiss()
  }, [asking])
}
