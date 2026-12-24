import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'

import en from './locales/en.json'
import nl from './locales/nl.json'
import es from './locales/es.json'
import fr from './locales/fr.json'
import de from './locales/de.json'

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'nl', label: 'Nederlands' },
  { code: 'es', label: 'Español' },
  { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch' },
] as const

export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number]['code']

const SUPPORTED_CODES: readonly string[] = SUPPORTED_LANGUAGES.map((lang) => lang.code)

export function isSupportedLanguage(code: string | null | undefined): code is SupportedLanguage {
  return Boolean(code) && SUPPORTED_CODES.includes(code as string)
}

/** "nl-BE" -> "nl", or null when the language is not one the app ships. */
export function languageOfLocale(locale: string | null | undefined): SupportedLanguage | null {
  const lang = locale?.split('-')[0]?.toLowerCase()
  return isSupportedLanguage(lang) ? lang : null
}

/**
 * The BCP 47 locale to format dates and numbers with.
 *
 * The UI language decides it, so a German interface does not show "Dec 24,
 * 3:00 PM". When the browser's locale is a regional form of that same
 * language ("en-GB" while the UI is English) the region is kept, so British
 * users still get day-first dates.
 */
export function currentLocale(): string {
  const lang = i18n.resolvedLanguage ?? i18n.language ?? 'en'
  let browser = ''
  try {
    browser = navigator.language ?? ''
  } catch {
    browser = ''
  }
  return browser && browser.split('-')[0].toLowerCase() === lang ? browser : lang
}

// Screen readers pick a pronunciation, and browsers spell-check and hyphenate,
// by the document's lang - so it has to follow the UI language. Registered
// before init so the initial detection fires it too.
i18n.on('languageChanged', (lng) => {
  if (typeof document !== 'undefined') document.documentElement.lang = lng
})

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      nl: { translation: nl },
      es: { translation: es },
      fr: { translation: fr },
      de: { translation: de },
    },
    fallbackLng: 'en',
    supportedLngs: [...SUPPORTED_CODES],
    // "nl-BE" from the browser resolves to "nl" rather than falling back to English.
    nonExplicitSupportedLngs: true,
    load: 'languageOnly',
    interpolation: {
      escapeValue: false,
    },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
    },
  })

export default i18n
