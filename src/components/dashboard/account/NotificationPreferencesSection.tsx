import { useState } from 'react'
import { updateBackendProfile } from '../../../lib/backendApi'
import { logAuditEvent } from '../../../lib/auditLog'
import { showToast } from '../../../lib/toast'
import { useAuth } from '../../../hooks/useAuth'
import type { NotificationPreferences } from '../../../types/user'
import { useTranslation } from 'react-i18next'

const TOGGLES: { key: keyof NotificationPreferences; label: string; description: string }[] = [
  {
    key: 'emailOnAssignment',
    label: 'notificationPrefs.assignment',
    description: 'notificationPrefs.assignmentDescription',
  },
  {
    key: 'emailOnMention',
    label: 'notificationPrefs.mention',
    description: 'notificationPrefs.mentionDescription',
  },
  {
    key: 'weeklyDigest',
    label: 'notificationPrefs.digest',
    description: 'notificationPrefs.digestDescription',
  },
  {
    key: 'productUpdates',
    label: 'notificationPrefs.product',
    description: 'notificationPrefs.productDescription',
  },
]

export function NotificationPreferencesSection() {
  const { t } = useTranslation()
  const { currentUser, userProfile, backendSessionToken, refreshUserProfile } = useAuth()
  const [savingKey, setSavingKey] = useState<string | null>(null)

  const handleToggle = async (key: keyof NotificationPreferences, value: boolean) => {
    if (!currentUser || !backendSessionToken) return
    setSavingKey(key)
    try {
      await updateBackendProfile(backendSessionToken, { notificationPreferences: { [key]: value } })
      await refreshUserProfile()
      await logAuditEvent(currentUser.uid, 'notification_preferences_updated', { key, value })
      showToast('success', t('notificationPrefs.saved'))
    } catch {
      showToast('error', t('notificationPrefs.saveFailed'))
    } finally {
      setSavingKey(null)
    }
  }

  return (
    <section className="space-y-4 border-b border-slate-100 py-8">
      <div>
        <h2 className="text-base font-semibold text-slate-900">{t('notifications.title')}</h2>
        <p className="text-sm text-slate-500">{t('notificationPrefs.description')}</p>
      </div>

      <div className="max-w-md space-y-3">
        {TOGGLES.map((toggle) => {
          const checked = userProfile?.notificationPreferences?.[toggle.key] ?? false
          return (
            <label
              key={toggle.key}
              className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-slate-100 px-4 py-3"
            >
              <div>
                <p className="text-sm font-medium text-slate-800">{t(toggle.label)}</p>
                <p className="text-xs text-slate-500">{t(toggle.description)}</p>
              </div>
              <input
                type="checkbox"
                checked={checked}
                disabled={savingKey === toggle.key}
                onChange={(event) => handleToggle(toggle.key, event.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 accent-orange-500"
              />
            </label>
          )
        })}
      </div>
    </section>
  )
}
