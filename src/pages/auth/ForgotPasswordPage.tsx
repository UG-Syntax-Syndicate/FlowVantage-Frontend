import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { sendPasswordResetEmail } from 'firebase/auth'
import { Loader2 } from 'lucide-react'
import { auth } from '../../lib/firebase'
import { getAuthErrorMessage } from '../../lib/authErrors'
import { showToast } from '../../lib/toast'
import { AuthLayout } from '../../components/auth/AuthLayout'
import { AuthField } from '../../components/auth/AuthField'
import { Alert } from '../../components/common/Alert'
import { useTranslation } from 'react-i18next'

const schema = z.object({
  email: z.string().min(1, 'auth.validation.emailRequired').email('auth.validation.emailInvalid'),
})

type FormValues = z.infer<typeof schema>

export function ForgotPasswordPage() {
  const { t } = useTranslation()
  const [formError, setFormError] = useState('')
  const [sent, setSent] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const onSubmit = async (values: FormValues) => {
    setFormError('')
    try {
      await sendPasswordResetEmail(auth, values.email, {
        url: `${window.location.origin}/auth/action`,
        handleCodeInApp: true,
      })
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error ? (error as { code: string }).code : ''
      if (code !== 'auth/user-not-found') {
        setFormError(getAuthErrorMessage(error))
        return
      }
    }
    // Always show success, even for unregistered emails, to avoid user enumeration.
    showToast('success', t('auth.forgot.sentToast'), t('auth.forgot.sentToastHint'))
    setSent(true)
  }

  return (
    <AuthLayout>
      <div className="space-y-1.5">
        <h2 className="text-3xl font-semibold text-slate-900">{t('auth.forgot.title')}</h2>
        <p className="text-sm text-slate-500">
          {t('auth.forgot.description')}
        </p>
      </div>

      {sent ? (
        <div className="mt-6 space-y-4">
          <Alert variant="success">
            {t('auth.forgot.sent')}
          </Alert>
          <Link
            to="/login"
            className="block w-full rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            {t('auth.backToSignIn')}
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <AuthField
            label={t('auth.email')}
            type="email"
            autoComplete="email"
            placeholder={t('auth.emailPlaceholder')}
            error={errors.email?.message && t(errors.email.message)}
            {...register('email')}
          />

          {formError && <Alert variant="error">{formError}</Alert>}

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-rail px-4 py-3 font-semibold text-white transition hover:bg-rail-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting && <Loader2 size={16} className="animate-spin" />}
            {isSubmitting ? t('auth.forgot.submitting') : t('auth.forgot.submit')}
          </button>

          <Link to="/login" className="block text-center text-sm text-accent-600 hover:text-accent-700">
            {t('auth.backToSignIn')}
          </Link>
        </form>
      )}
    </AuthLayout>
  )
}
