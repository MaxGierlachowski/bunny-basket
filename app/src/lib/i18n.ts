// German texts are the keys, English (i18n-en.ts) the translation. The device language decides, as in Agentbox UI.
import { getLocales } from 'expo-localization'
import { EN } from './i18n-en'

export type Lang = 'de' | 'en'

const deviceLanguage = (() => {
  try {
    return getLocales()[0]?.languageCode ?? 'en'
  } catch {
    return 'en'
  }
})()

export const lang: Lang = deviceLanguage === 'de' ? 'de' : 'en'
/** For Intl formatters: Austrian German (Jänner) or British English (day before month, 24 h). */
export const locale = lang === 'de' ? 'de-AT' : 'en-GB'

/** "Weiter@@tour" is the same German word with its own translation where it means something else. */
export function t(key: string, vars: Record<string, string | number> = {}) {
  const de = key.includes('@@') ? key.slice(0, key.indexOf('@@')) : key
  const text = lang === 'de' ? de : (EN[key] ?? de)
  return text.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''))
}

/** Inline pair for texts that only appear in one place (demo data). */
export const L = (de: string, en: string) => (lang === 'de' ? de : en)
