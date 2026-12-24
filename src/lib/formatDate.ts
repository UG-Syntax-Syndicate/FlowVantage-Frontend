import i18n, { currentLocale } from '../i18n'

const DAY_MS = 86_400_000

// Every formatter reads the UI locale at call time, so a language switch is
// picked up on the next render rather than frozen at module load.

export function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString(currentLocale(), { month: 'short', day: 'numeric' })
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(currentLocale(), { hour: 'numeric', minute: '2-digit' })
}

export function formatInboxTimestamp(iso: string, now: Date = new Date()): string {
  const date = new Date(iso)
  const isSameDay =
    date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate()
  return isSameDay ? formatTime(iso) : formatShortDate(iso)
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(currentLocale(), {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function formatDuration(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  return `${hours}h ${minutes}m`
}

export function formatRelativeToNow(iso: string, now: Date = new Date()): string {
  const diffDays = Math.round((new Date(iso).getTime() - now.getTime()) / DAY_MS)
  if (diffDays === 0) return i18n.t('time.today')
  const formatter = new Intl.RelativeTimeFormat(currentLocale(), { numeric: 'auto' })
  if (Math.abs(diffDays) < 7) return formatter.format(diffDays, 'day')
  const diffWeeks = Math.round(diffDays / 7)
  return formatter.format(diffWeeks, 'week')
}

/**
 * "now", "4m", "3h", "2d", "5w" - the compact form a notification feed needs.
 *
 * Distinct from formatRelativeToNow above, which rounds to whole days and so
 * calls everything that happened today "Today". In a feed where the top item
 * is usually seconds old, that is the one distinction worth keeping.
 */
export function formatCompactAgo(iso: string, now: Date = new Date()): string {
  const seconds = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 1000))
  if (seconds < 45) return i18n.t('time.now')
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return i18n.t('time.compactMinutes', { count: minutes })
  const hours = Math.round(minutes / 60)
  if (hours < 24) return i18n.t('time.compactHours', { count: hours })
  const days = Math.round(hours / 24)
  if (days < 7) return i18n.t('time.compactDays', { count: days })
  const weeks = Math.round(days / 7)
  if (weeks < 53) return i18n.t('time.compactWeeks', { count: weeks })
  return i18n.t('time.compactYears', { count: Math.round(weeks / 52) })
}
