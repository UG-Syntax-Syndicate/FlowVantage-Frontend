import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { updatePassword } from 'firebase/auth'
import { Loader2 } from 'lucide-react'
import { getAuthErrorMessage } from '../../../lib/authErrors'
import { logAuditEvent } from '../../../lib/auditLog'
import { showToast } from '../../../lib/toast'
import { useAuth } from '../../../hooks/useAuth'
import { Alert } from '../../common/Alert'
import { ReauthModal } from './ReauthModal'
import { useTranslation } from 'react-i18next'

const schema = z
  .object({
    newPassword: z.string().min(12, 'auth.validation.passwordLength'),
    confirmPassword: z.string().min(1, 'changePassword.confirmRequired'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'auth.validation.mismatch',
    path: ['confirmPassword'],
  })

type FormValues = z.infer<typeof schema>

interface ChangePasswordSectionProps {
  /** Renders just the form (no heading/border), for use inside a Dialog. */
  compact?: boolean
}

export function ChangePasswordSection({ compact = false }: ChangePasswordSectionProps) {
  const { t } = useTranslation()
  const { currentUser } = useAuth()
  const [reauthOpen, setReauthOpen] = useState(false)
  const [pendingValues, setPendingValues] = useState<FormValues | null>(null)
  const [error, setError] = useState('')

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  if (!currentUser?.providerData.some((p) => p.providerId === 'password')) {
    const noPasswordMessage = (
      <p className="text-sm text-slate-500">
        {t('changePassword.noPassword')}
      </p>
    )
    if (compact) {
      return noPasswordMessage
    }
    return (
      <section className="space-y-2 border-b border-slate-100 py-8">
        <h2 className="text-base font-semibold text-slate-900">{t('auth.password')}</h2>
        {noPasswordMessage}
      </section>
    )
  }

  const onSubmit = (values: FormValues) => {
    setError('')
    setPendingValues(values)
    setReauthOpen(true)
  }

  const completePasswordChange = async () => {
    setReauthOpen(false)
    if (!currentUser || !pendingValues) return
    try {
      await updatePassword(currentUser, pendingValues.newPassword)
      await logAuditEvent(currentUser.uid, 'password_changed')
      showToast('success', t('changePassword.updated'))
      reset()
    } catch (caught) {
      setError(getAuthErrorMessage(caught))
    } finally {
      setPendingValues(null)
    }
  }

  const content = (
    <>
      {!compact && (
        <div>
          <h2 className="text-base font-semibold text-slate-900">{t('auth.password')}</h2>
          <p className="text-sm text-slate-500">{t('changePassword.description')}</p>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="max-w-sm space-y-3">
        <div className="space-y-1.5">
          <label htmlFor="newPassword" className="text-sm font-medium text-slate-700">
            {t('auth.action.newPassword')}
          </label>
          <input
            id="newPassword"
            type="password"
            autoComplete="new-password"
            {...register('newPassword')}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-accent-400 focus:ring-2 focus:ring-accent-100"
          />
          {errors.newPassword && <p className="text-sm text-rose-600">{t(errors.newPassword.message ?? '')}</p>}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="confirmPassword" className="text-sm font-medium text-slate-700">
            {t('auth.action.confirmNewPassword')}
          </label>
          <input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            {...register('confirmPassword')}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-accent-400 focus:ring-2 focus:ring-accent-100"
          />
          {errors.confirmPassword && (
            <p className="text-sm text-rose-600">{t(errors.confirmPassword.message ?? '')}</p>
          )}
        </div>

        {error && <Alert variant="error">{error}</Alert>}

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center gap-1.5 rounded-lg bg-accent-500 px-4 py-2 text-sm font-semibold text-white hover:bg-accent-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting && <Loader2 size={14} className="animate-spin" />}
          {isSubmitting ? t('common.updating') : t('changePassword.submit')}
        </button>
      </form>

      <ReauthModal
        open={reauthOpen}
        onCancel={() => {
          setReauthOpen(false)
          setPendingValues(null)
        }}
        onSuccess={completePasswordChange}
      />
    </>
  )

  if (compact) {
    return <div className="space-y-3">{content}</div>
  }

  return <section className="space-y-4 border-b border-slate-100 py-8">{content}</section>
}
