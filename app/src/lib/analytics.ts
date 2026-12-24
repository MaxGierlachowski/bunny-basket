import { createAnalytics, describeDevice } from '@mxgi/app-kit/analytics'
import { useAnalyticsState } from '@mxgi/app-kit/native'
import * as Application from 'expo-application'
import * as Device from 'expo-device'
import { getLocales } from 'expo-localization'
import { Platform } from 'react-native'
import { useSettings } from '@/store/settings'
import { keyValue } from '@/store/storage'

/** Secret of the write client, only in store builds (GitHub secret ANALYTICS_CLIENT_SECRET). It may only send events. */
const SECRET = process.env.EXPO_PUBLIC_ANALYTICS_SECRET

/**
 * Product analytics through the shared OpenPanel (docs/analytics.md lists every event). Opt-in: nothing leaves the phone
 * before the person agrees, and a "no" drops what was collected. Off in builds without EXPO_PUBLIC_ANALYTICS_URL and
 * EXPO_PUBLIC_ANALYTICS_SECRET (development, tests, web, self-hosted builds). Never track recipes, ingredients, list
 * items, food, calories, body data, names, household names, prompts or other text people type.
 */
export const analytics = createAnalytics({
  url: process.env.EXPO_PUBLIC_ANALYTICS_URL,
  /** The "App" client of the Bunny Basket project in the shared OpenPanel. */
  clientId: 'f3cd839c-83bc-4f36-b3f5-683e2d7f8afb',
  secret: SECRET,
  enabled: !!SECRET && Platform.OS !== 'web',
  storage: keyValue,
  storageKey: 'bunny-basket-analytics',
  context: () => ({ demo: useSettings.getState().demo || undefined }),
  ...describeDevice({
    app: 'bunny-basket',
    release: `${Application.nativeApplicationVersion} (${Application.nativeBuildVersion})`,
    country: getLocales()[0]?.regionCode,
    os: Platform.OS === 'ios' ? 'ios' : 'android',
    osVersion: Device.osVersion,
    brand: Device.brand,
    model: Device.modelName,
  }),
})

export const { available: analyticsAvailable, track, setConsent } = analytics
export const useAnalytics = () => useAnalyticsState(analytics)
