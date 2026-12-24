import type { Locale } from 'date-fns'
import { de, enGB, enUS, es, fr, nl } from 'date-fns/locale'
import { currentLocale } from './index'

/** The date-fns locale matching the UI language, for react-day-picker and date-fns helpers. */
export function dateFnsLocale(): Locale {
  const locale = currentLocale()
  switch (locale.split('-')[0]) {
    case 'nl':
      return nl
    case 'es':
      return es
    case 'fr':
      return fr
    case 'de':
      return de
    default:
      return locale === 'en-US' || locale === 'en' ? enUS : enGB
  }
}

/** Weekday names starting from Sunday, matching the app's Sunday-first grids. */
export function weekdayLabels(width: 'narrow' | 'short'): string[] {
  const formatter = new Intl.DateTimeFormat(currentLocale(), { weekday: width })
  // 2025-01-05 was a Sunday; noon avoids any DST edge.
  return Array.from({ length: 7 }, (_, i) => formatter.format(new Date(2025, 0, 5 + i, 12)))
}
