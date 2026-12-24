import { ArrowDownToLine, ArrowUpFromLine } from 'lucide-react'
import type { IntegrationResourceSupport } from '../../../types/integrations'
import { useTranslation } from 'react-i18next'

/**
 * What a connected integration can read and write.
 *
 * Driven by the backend's adapter registry rather than a list kept here, so it
 * cannot claim an operation the server has no code for. The labels turn
 * resource names into something a non-technical reader recognises; an unlisted
 * resource falls back to its own name rather than being hidden, so a newly
 * added one shows up without a frontend change.
 */
const RESOURCE_LABELS: Record<string, { read: string; write: string }> = {
  messages: { read: 'integrations.capabilities.messages.read', write: 'integrations.capabilities.messages.write' },
  channels: { read: 'integrations.capabilities.channels.read', write: 'integrations.capabilities.channels.write' },
  files: { read: 'integrations.capabilities.files.read', write: 'integrations.capabilities.files.write' },
  meetings: { read: 'integrations.capabilities.meetings.read', write: 'integrations.capabilities.meetings.write' },
  contacts: { read: 'integrations.capabilities.contacts.read', write: 'integrations.capabilities.contacts.write' },
  administrations: { read: 'integrations.capabilities.administrations.read', write: 'integrations.capabilities.administrations.write' },
  glAccounts: { read: 'integrations.capabilities.glAccounts.read', write: 'integrations.capabilities.glAccounts.write' },
  salesInvoices: { read: 'integrations.capabilities.salesInvoices.read', write: 'integrations.capabilities.salesInvoices.write' },
}

interface ConnectionCapabilitiesProps {
  resources: Record<string, IntegrationResourceSupport>
}

export function ConnectionCapabilities({ resources }: ConnectionCapabilitiesProps) {
  const { t } = useTranslation()
  const entries = Object.entries(resources)
  if (entries.length === 0) return null

  return (
    <div className="flex flex-col gap-2.5">
      <h3 className="text-sm font-semibold text-slate-900">{t('integrations.capabilities.title')}</h3>
      <ul className="flex flex-col gap-1.5">
        {entries.flatMap(([resource, support]) => {
          const labels = RESOURCE_LABELS[resource]
          const rows = []
          if (support.get) {
            rows.push(
              <li key={`${resource}-get`} className="flex items-center gap-2 text-sm text-slate-600">
                <ArrowDownToLine size={14} strokeWidth={2} className="shrink-0 text-slate-400" />
                {labels ? t(labels.read) : t('integrations.capabilities.genericRead', { resource })}
              </li>,
            )
          }
          if (support.post) {
            rows.push(
              <li key={`${resource}-post`} className="flex items-center gap-2 text-sm text-slate-600">
                <ArrowUpFromLine size={14} strokeWidth={2} className="shrink-0 text-slate-400" />
                {labels ? t(labels.write) : t('integrations.capabilities.genericWrite', { resource })}
              </li>,
            )
          }
          return rows
        })}
      </ul>
    </div>
  )
}
