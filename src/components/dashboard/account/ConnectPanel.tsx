import { useState } from 'react'
import { ArrowRight, Check, Loader2, Unlink } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '../../ui/button'
import { Alert } from '../../common/Alert'
import { ConfirmDialog } from '../../common/ConfirmDialog'
import { CredentialConnectModal } from './CredentialConnectModal'
import { ConnectionCapabilities } from './ConnectionCapabilities'
import { ProviderSetupGuide } from './ProviderSetupGuide'
import { useDisconnectConnection, useStartConnection } from '../../../hooks/useIntegrationsData'
import type { IntegrationConnection } from '../../../types/integrations'
import type { IntegrationIconName } from './IntegrationIcon'
import { showToast } from '../../../lib/toast'
import { ConnectionSyncStatus } from '../../../features/integrations/components/ConnectionSyncStatus'
import { useTranslation } from 'react-i18next'

interface ConnectPanelProps {
  connection: IntegrationConnection
  icon: IntegrationIconName
}

/**
 * The connect/disconnect control for any provider in the generic framework.
 *
 * Two shapes, decided by the vendor rather than by us: an OAuth provider gets
 * a single Connect button that sends you to the vendor's own sign-in, and an
 * api_key provider gets a form, because those vendors offer no sign-in to send
 * anyone to. Both end in the same place - a connection stored encrypted,
 * shown here as "Connected".
 */
export function ConnectPanel({ connection, icon }: ConnectPanelProps) {
  const { t } = useTranslation()
  const startConnection = useStartConnection()
  const disconnect = useDisconnectConnection(connection.id)
  const [confirmingDisconnect, setConfirmingDisconnect] = useState(false)
  const [credentialModalOpen, setCredentialModalOpen] = useState(false)

  async function handleConnect() {
    try {
      await startConnection.mutateAsync(connection.id)
      // On success the browser navigates away, so nothing runs after this.
    } catch {
      showToast('error', t('integrations.connect.startFailed', { name: connection.name }))
    }
  }

  async function handleDisconnect() {
    try {
      await disconnect.mutateAsync()
      setConfirmingDisconnect(false)
      showToast('success', t('integrations.connect.disconnected', { name: connection.name }))
    } catch {
      showToast('error', t('integrations.connect.disconnectFailed', { name: connection.name }))
    }
  }

  // Checked before `connected`, because a provider backed by another's sign-in
  // has no connection row of its own: a Disconnect button here would delete a
  // row keyed to this provider, find nothing, and report success while
  // changing nothing. Managing it means managing the Google connection.
  if (connection.tokenSource) {
    const sourceName = connection.tokenSource === 'google' ? 'Google' : connection.tokenSource
    return (
      <div className="flex flex-col gap-3">
        <Alert variant={connection.connected ? 'success' : 'info'}>
          {connection.connected ? (
            <span className="flex items-center gap-2">
              <Check size={15} strokeWidth={2.5} className="shrink-0" />
              {connection.accountLabel
                ? t('integrations.connect.throughAccountLabel', { source: sourceName, label: connection.accountLabel })
                : t('integrations.connect.throughAccount', { source: sourceName })}
            </span>
          ) : (
            <>
              {t('integrations.connect.partOf', { name: connection.name, source: sourceName })}
            </>
          )}
        </Alert>

        {connection.connected && connection.resources && (
          <ConnectionCapabilities resources={connection.resources} />
        )}

        <ConnectionSyncStatus connection={connection} />

        <Link
          to={`/dashboard/account/integrations/${connection.tokenSource}`}
          className={
            connection.connected
              ? 'flex w-fit items-center gap-1.5 rounded-lg border border-line px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50'
              : 'flex w-fit items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-sm font-medium text-white hover:brightness-95'
          }
        >
          {connection.connected
            ? t('integrations.connect.manage', { name: sourceName })
            : t('integrations.connect.connectName', { name: sourceName })}
          <ArrowRight size={14} strokeWidth={2} />
        </Link>
      </div>
    )
  }

  if (connection.connected) {
    return (
      <div className="flex flex-col gap-4">
        <Alert variant="success">
          <span className="flex items-center gap-2">
            <Check size={15} strokeWidth={2.5} className="shrink-0" />
            {connection.accountLabel
              ? t('integrations.connect.connectedAs', { label: connection.accountLabel })
              : t('integrations.result.connected')}
          </span>
        </Alert>

        {connection.resources && <ConnectionCapabilities resources={connection.resources} />}

        <ConnectionSyncStatus
          connection={connection}
          onReconnect={connection.kind === 'oauth' ? handleConnect : () => setCredentialModalOpen(true)}
        />

        <div className="flex flex-wrap gap-2">
          {/* Signing in again renews an expired grant and picks up any
              permission added since the first connection (Drive file
              listing, Outlook calendars). */}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={connection.kind === 'oauth' ? handleConnect : () => setCredentialModalOpen(true)}
            disabled={startConnection.isPending}
          >
            {connection.kind === 'oauth' ? t('integrations.connect.reconnect') : t('integrations.connect.updateCredentials')}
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

        {credentialModalOpen && (
          <CredentialConnectModal
            connection={connection}
            icon={icon}
            onClose={() => setCredentialModalOpen(false)}
          />
        )}

        <ConfirmDialog
          open={confirmingDisconnect}
          title={t('integrations.connect.disconnectTitle', { name: connection.name })}
          description={t('integrations.connect.disconnectDescription', { name: connection.name })}
          confirmLabel={t('integrations.connect.disconnect')}
          danger
          loading={disconnect.isPending}
          onCancel={() => setConfirmingDisconnect(false)}
          onConfirm={handleDisconnect}
        />
      </div>
    )
  }

  // Gmail and Drive do not have their own sign-in: one Google authorisation
  // covers them. Rather than a second Connect button that starts the same
  // flow, point at the Google page so it is clear there is one connection.
  if (!connection.configured) {
    // Not a dead end: show exactly how to create the credentials, and the
    // redirect URI this server expects.
    return (
      <ProviderSetupGuide
        providerId={connection.id}
        providerName={connection.name}
        setup={connection.setup}
      />
    )
  }

  if (connection.kind === 'api_key' && connection.credentialFields) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-slate-500">
          {t('integrations.connect.apiKeyIntro', { name: connection.name })}
        </p>
        <Button type="button" onClick={() => setCredentialModalOpen(true)}>
          {t('integrations.connect.connectName', { name: connection.name })}
        </Button>

        {credentialModalOpen && (
          <CredentialConnectModal
            connection={connection}
            icon={icon}
            onClose={() => setCredentialModalOpen(false)}
          />
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm text-slate-500">
        {t('integrations.connect.oauthIntro', { name: connection.name })}
      </p>
      <Button type="button" onClick={handleConnect} disabled={startConnection.isPending}>
        {startConnection.isPending ? (
          <>
            <Loader2 size={15} className="animate-spin" />
            {t('integrations.connect.redirecting', { name: connection.name })}
          </>
        ) : (
          t('integrations.connect.connectName', { name: connection.name })
        )}
      </Button>
    </div>
  )
}
