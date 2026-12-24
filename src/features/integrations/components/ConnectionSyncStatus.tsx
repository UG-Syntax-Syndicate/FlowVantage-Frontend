import { AlertTriangle, CheckCircle2, Loader2, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatDistanceToNow } from 'date-fns'
import { Button } from '../../../components/ui/button'
import { showToast } from '../../../lib/toast'
import type { IntegrationConnection, IntegrationResourceSync } from '../../../types/integrations'
import { useRequestSync } from '../hooks'
import { useTranslation } from 'react-i18next'
import i18n from '../../../i18n'
import { dateFnsLocale } from '../../../i18n/dateLocale'
import { formatQuantity } from '../../../lib/quantity'

const RESOURCE_LABELS: Record<string, string> = {
  messages: 'sync.resources.messages',
  events: 'sync.resources.events',
  meetings: 'sync.resources.meetings',
  files: 'sync.resources.files',
  contacts: 'sync.resources.contacts',
  outstandingInvoices: 'sync.resources.outstandingInvoices',
}

function resourceLabel(resource: string): string {
  return RESOURCE_LABELS[resource] ? i18n.t(RESOURCE_LABELS[resource]) : resource
}

function describe(resource: IntegrationResourceSync): { tone: 'busy' | 'ok' | 'warn'; text: string } {
  if (resource.lastError) {
    return { tone: 'warn', text: resource.lastError }
  }

  if (resource.phase === 'pending') {
    return { tone: 'busy', text: i18n.t('sync.waiting') }
  }

  if (resource.phase === 'backfill') {
    return { tone: 'busy', text: i18n.t('sync.importing', { count: resource.itemsSynced, formatted: formatQuantity(resource.itemsSynced) }) }
  }

  const when = resource.lastSuccessAt
    ? formatDistanceToNow(new Date(resource.lastSuccessAt), { addSuffix: true, locale: dateFnsLocale() })
    : i18n.t('sync.justNow')
  return {
    tone: 'ok',
    text: i18n.t('sync.upToDate', { count: resource.itemsSynced, formatted: formatQuantity(resource.itemsSynced), when }),
  }
}

const TONE_ICON = {
  busy: <Loader2 size={14} strokeWidth={2} className="shrink-0 animate-spin text-accent-600" />,
  ok: <CheckCircle2 size={14} strokeWidth={2} className="shrink-0 text-emerald-600" />,
  warn: <AlertTriangle size={14} strokeWidth={2} className="shrink-0 text-amber-600" />,
}

interface ConnectionSyncStatusProps {
  connection: IntegrationConnection
  /** Starts the provider's sign-in again, for a grant that needs renewing. */
  onReconnect?: () => void
}

/**
 * What the sync is doing with this connection: importing, up to date, or
 * waiting for the user to reconnect. Polled while an import is running (see
 * useConnections), so the count moves without a refresh.
 */
export function ConnectionSyncStatus({ connection, onReconnect }: ConnectionSyncStatusProps) {
  const { t } = useTranslation()
  const requestSync = useRequestSync()

  if (!connection.connected || connection.sync.length === 0) return null

  async function handleSyncNow() {
    try {
      await requestSync.mutateAsync(connection.id)
      showToast('success', t('sync.started', { name: connection.name }))
    } catch {
      showToast('error', t('sync.startFailed', { name: connection.name }))
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-slate-900">{t('sync.title')}</h3>
        <div className="flex items-center gap-2">
          <Link to="/dashboard/email" className="text-xs font-medium text-accent-600 hover:underline">
            {t('sync.openMail')}
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleSyncNow}
            disabled={requestSync.isPending || connection.status === 'needs_reauth'}
          >
            <RefreshCw size={13} strokeWidth={2} className={requestSync.isPending ? 'animate-spin' : undefined} />
            {t('googleCalendar.syncNow')}
          </Button>
        </div>
      </div>

      {connection.status === 'needs_reauth' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          <span>
            {t('sync.stopped', { name: connection.name })}
          </span>
          {onReconnect && (
            <Button type="button" size="sm" onClick={onReconnect}>
              {t('integrations.connect.reconnect')}
            </Button>
          )}
        </div>
      )}

      <ul className="flex flex-col gap-2">
        {connection.sync.map((resource) => {
          const { tone, text } = describe(resource)
          return (
            <li key={resource.resource} className="flex items-start gap-2 text-sm">
              <span className="mt-0.5">{TONE_ICON[tone]}</span>
              <span className="min-w-0">
                <span className="font-medium text-slate-800">{resourceLabel(resource.resource)}</span>
                <span className="text-slate-500"> — {text}</span>
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
