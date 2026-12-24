import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { deleteUser } from 'firebase/auth'
import { destroyCloudinaryAsset, extractCloudinaryPublicId } from '../../../lib/cloudinaryUpload'
import { getAuthErrorMessage } from '../../../lib/authErrors'
import { logAuditEvent } from '../../../lib/auditLog'
import { showToast } from '../../../lib/toast'
import { useAuth } from '../../../hooks/useAuth'
import { Alert } from '../../common/Alert'
import { ConfirmDialog } from '../../common/ConfirmDialog'
import { ReauthModal } from './ReauthModal'

interface DeleteAccountSectionProps {
  /** Renders as a compact label + button row instead of a full stacked section. */
  compact?: boolean
}

export function DeleteAccountSection({ compact = false }: DeleteAccountSectionProps) {
  const { t } = useTranslation()
  const { currentUser, userProfile } = useAuth()
  const navigate = useNavigate()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [reauthOpen, setReauthOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  const performDeletion = async () => {
    if (!currentUser) return
    setDeleting(true)
    setError('')
    try {
      await logAuditEvent(currentUser.uid, 'account_deletion_initiated')

      const avatarPublicId = extractCloudinaryPublicId(userProfile?.photoURL)
      if (avatarPublicId) {
        destroyCloudinaryAsset(avatarPublicId)
      }

      // TODO(backend): there is no DELETE /auth/me endpoint yet, so this only
      // revokes Firebase access - the Postgres user row (and owned projects/
      // contacts/etc.) is left behind. Needs a backend endpoint before this
      // is a real account deletion.
      await deleteUser(currentUser)

      showToast('success', t('deleteAccount.deletedToast'))
      navigate('/login', { replace: true })
    } catch (caught) {
      const code = caught && typeof caught === 'object' && 'code' in caught ? (caught as { code: string }).code : ''
      if (code === 'auth/requires-recent-login') {
        setDeleting(false)
        setConfirmOpen(false)
        setReauthOpen(true)
        return
      }
      setError(getAuthErrorMessage(caught))
    } finally {
      setDeleting(false)
    }
  }

  const trigger = (
    <button
      type="button"
      onClick={() => setConfirmOpen(true)}
      className={
        compact
          ? 'shrink-0 rounded-lg border border-rose-200 px-3 py-1.5 text-sm font-medium text-rose-600 hover:bg-rose-50'
          : 'rounded-lg border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50'
      }
    >
      {compact ? t('deleteAccount.buttonCompact') : t('deleteAccount.title')}
    </button>
  )

  const modals = (
    <>
      <ConfirmDialog
        open={confirmOpen}
        title={t('deleteAccount.confirmTitle')}
        description={t('deleteAccount.confirmDesc')}
        confirmLabel={t('deleteAccount.confirmLabel')}
        confirmationPhrase={currentUser?.email ?? undefined}
        danger
        loading={deleting}
        error={error}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={performDeletion}
      />

      <ReauthModal
        open={reauthOpen}
        onCancel={() => setReauthOpen(false)}
        onSuccess={() => {
          setReauthOpen(false)
          performDeletion()
        }}
      />
    </>
  )

  if (compact) {
    return (
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-rose-700">{t('deleteAccount.title')}</p>
          <p className="text-sm text-slate-500">{t('deleteAccount.compactDesc')}</p>
          {error && (
            <div className="mt-2">
              <Alert variant="error">{error}</Alert>
            </div>
          )}
        </div>
        {trigger}
        {modals}
      </div>
    )
  }

  return (
    <section className="space-y-3 py-8">
      <div>
        <h2 className="text-base font-semibold text-rose-700">{t('deleteAccount.heading')}</h2>
        <p className="text-sm text-slate-500">{t('deleteAccount.fullDesc')}</p>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        className="rounded-lg border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50"
      >
        {t('deleteAccount.title')}
      </button>

      {modals}
    </section>
  )
}