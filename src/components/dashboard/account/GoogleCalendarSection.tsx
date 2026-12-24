import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CalendarCheck, RefreshCw, Unlink } from 'lucide-react'
import { Button } from '../../ui/button'
import { Skeleton } from '../../ui/skeleton'
import { Alert } from '../../common/Alert'
import { ConfirmDialog } from '../../common/ConfirmDialog'
import { ProviderSetupGuide } from './ProviderSetupGuide'
import {
  useConnectGoogleCalendar,
  useDisconnectGoogleCalendar,
  useGoogleCalendarStatus,
  useSyncGoogleCalendar,
} from '../../../hooks/useIntegrationsData'
import { showToast } from '../../../lib/toast'
import { currentLocale } from '../../../i18n'
import { useTranslation } from 'react-i18next'

/**
 * Google Calendar link.
 *
 * The backend has had the whole two-way sync — OAuth, token refresh, push on
 * write and an incremental pull — with no UI at all, so there was no way to
 * connect an account. The OAuth callback lands back here with
 * ?googleCalendar=<status>, which is read once and cleared so a refresh does
 * not re-announce it.
 */
const CALLBACK_MESSAGES: Record<string, { variant: 'success' | 'error'; message: string }> = {
  connected: { variant: 'success', message: 'googleCalendar.result.connected' },
  denied: { variant: 'error', message: 'googleCalendar.result.denied' },
  error: { variant: 'error', message: 'googleCalendar.result.error' },
}

export function GoogleCalendarSection() {
  const { t } = useTranslation()
  const { data: status, isLoading } = useGoogleCalendarStatus()
  const connect = useConnectGoogleCalendar()
  const disconnect = useDisconnectGoogleCalendar()
  const sync = useSyncGoogleCalendar()
  const [searchParams, setSearchParams] = useSearchParams()
  const [confirmingDisconnect, setConfirmingDisconnect] = useState(false)

  const callbackStatus = searchParams.get('googleCalendar')

  useEffect(() => {
    if (!callbackStatus) return
    const result = CALLBACK_MESSAGES[callbackStatus]
    if (result) showToast(result.variant, t(result.message))
    // Drop the param so a refresh doesn't replay the toast.
    const next = new URLSearchParams(searchParams)
    next.delete('googleCalendar')
    setSearchParams(next, { replace: true })
  }, [callbackStatus, searchParams, setSearchParams])

  const connected = status?.connected ?? false
  const configured = status?.configured ?? false

  async function handleConnect() {
    try {
      await connect.mutateAsync()
    } catch {
      // The redirect never happened, so the user is still here to be told.
      showToast('error', t('integrations.connect.startFailed', { name: 'Google' }))
    }
  }

  async function handleSync() {
    try {
      const { applied, fullResync } = await sync.mutateAsync()
      showToast(
        'success',
        applied === 0 ? t('googleCalendar.upToDate') : t('googleCalendar.synced', { count: applied }),
        fullResync ? t('googleCalendar.fullResync') : undefined,
      )
    } catch (error) {
      showToast('error', t('googleCalendar.syncFailed'), error instanceof Error ? error.message : undefined)
    }
  }

  async function handleDisconnect() {
    try {
      await disconnect.mutateAsync()
      setConfirmingDisconnect(false)
      showToast('success', t('integrations.connect.disconnected', { name: 'Google Calendar' }))
    } catch {
      showToast('error', t('integrations.connect.disconnectFailed', { name: 'Google Calendar' }))
    }
  }

  if (isLoading) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-9 w-48" />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <CalendarCheck size={17} strokeWidth={1.9} className="text-primary" />
          Google Calendar
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          {t('googleCalendar.description')}
        </p>
      </div>

      {!configured ? (
        <ProviderSetupGuide
          providerId="google_calendar"
          providerName="Google Calendar"
          setup={status?.setup ?? null}
        />
      ) : connected ? (
        <>
          {status?.lastError ? (
            <Alert variant="error">
              {t('googleCalendar.lastFailed', { error: status.lastError })}
            </Alert>
          ) : (
            <Alert variant="success">
              {t('googleCalendar.connected')}{' '}
              {status?.lastSyncedAt
                ? t('googleCalendar.lastImported', { date: new Date(status.lastSyncedAt).toLocaleString(currentLocale()) })
                : t('googleCalendar.firstImport')}
            </Alert>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={handleSync} disabled={sync.isPending}>
              <RefreshCw size={14} strokeWidth={2} className={sync.isPending ? 'animate-spin' : undefined} />
              {sync.isPending ? t('googleCalendar.syncing') : t('googleCalendar.syncNow')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setConfirmingDisconnect(true)}
              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            >
              <Unlink size={14} strokeWidth={2} />
              {t('integrations.connect.disconnect')}
            </Button>
          </div>
        </>
      ) : (
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm text-slate-500">
            {t('googleCalendar.redirectNote')}
          </p>
          <Button type="button" size="sm" onClick={handleConnect} disabled={connect.isPending}>
            {connect.isPending ? t('googleCalendar.redirecting') : t('integrations.connect.connectName', { name: 'Google Calendar' })}
          </Button>

          {/* The unified sign-in covers this and more in the same consent, so
              it is worth offering - but calendar-only stays available for
              anyone who does not want to grant mail access. */}
          <p className="text-xs leading-relaxed text-slate-400">
            {t('googleCalendar.wantMore')}{' '}
            <Link to="/dashboard/account/integrations/google" className="font-medium text-primary hover:underline">
              {t('googleCalendar.connectOnce')}
            </Link>{' '}
            {t('googleCalendar.allThree')}
          </p>
        </div>
      )}

      <ConfirmDialog
        open={confirmingDisconnect}
        title={t('integrations.connect.disconnectTitle', { name: 'Google Calendar' })}
        description={t('googleCalendar.disconnectDescription')}
        confirmLabel={t('integrations.connect.disconnect')}
        danger
        loading={disconnect.isPending}
        onCancel={() => setConfirmingDisconnect(false)}
        onConfirm={handleDisconnect}
      />
    </div>
  )
}
