import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { verifyBeforeUpdateEmail } from 'firebase/auth'
import { Loader2 } from 'lucide-react'
import { getAuthErrorMessage } from '../../../lib/authErrors'
import { logAuditEvent } from '../../../lib/auditLog'
import { useAuth } from '../../../hooks/useAuth'
import { Alert } from '../../common/Alert'
import { ReauthModal } from './ReauthModal'
import { useTranslation } from 'react-i18next'

const schema = z.object({
  email: z.string().min(1, 'auth.validation.emailRequired').email('auth.validation.emailInvalid'),
})

type FormValues = z.infer<typeof schema>

interface ChangeEmailSectionProps {
  /** Renders just the form (no heading/border), for use inside a Dialog. */
  compact?: boolean
}

export function ChangeEmailSection({ compact = false }: ChangeEmailSectionProps) {
  const { t } = useTranslation()
  const { currentUser, userProfile } = useAuth()
  const [reauthOpen, setReauthOpen] = useState(false)
  const [pendingEmail, setPendingEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const onSubmit = (values: FormValues) => {
    setError('')
    setMessage('')
    setPendingEmail(values.email)
    setReauthOpen(true)
  }

  const completeEmailChange = async () => {
    setReauthOpen(false)
    if (!currentUser) return
    try {
      await verifyBeforeUpdateEmail(currentUser, pendingEmail)
      await logAuditEvent(currentUser.uid, 'email_change_requested', { newEmail: pendingEmail })
      setMessage(t('changeEmail.sent', { email: pendingEmail }))
    } catch (caught) {
      setError(getAuthErrorMessage(caught))
    }
  }

  const content = (
    <>
      {!compact && (
        <div>
          <h2 className="text-base font-semibold text-slate-900">{t('changeEmail.title')}</h2>
          <p className="text-sm text-slate-500">
            {t('changeEmail.current')} <span className="font-medium text-slate-700">{userProfile?.email ?? currentUser?.email}</span>
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="max-w-sm space-y-3">
        <div className="space-y-1.5">
          <label htmlFor="newEmail" className="text-sm font-medium text-slate-700">
            {t('changeEmail.newLabel')}
          </label>
          <input
            id="newEmail"
            type="email"
            {...register('email')}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-accent-400 focus:ring-2 focus:ring-accent-100"
            placeholder="new@company.com"
          />
          {errors.email && <p className="text-sm text-rose-600">{t(errors.email.message ?? '')}</p>}
        </div>

        {message && <Alert variant="success">{message}</Alert>}
        {error && <Alert variant="error">{error}</Alert>}

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center gap-1.5 rounded-lg bg-accent-500 px-4 py-2 text-sm font-semibold text-white hover:bg-accent-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting && <Loader2 size={14} className="animate-spin" />}
          {isSubmitting ? t('common.updating') : t('changeEmail.submit')}
        </button>
      </form>

      <ReauthModal
        open={reauthOpen}
        onCancel={() => setReauthOpen(false)}
        onSuccess={completeEmailChange}
      />
    </>
  )

  if (compact) {
    return <div className="space-y-3">{content}</div>
  }

  return <section className="space-y-4 border-b border-slate-100 py-8">{content}</section>
}
