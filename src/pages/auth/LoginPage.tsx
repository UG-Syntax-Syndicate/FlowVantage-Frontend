import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { signInWithEmailAndPassword } from 'firebase/auth'
import { Loader2 } from 'lucide-react'
import { auth } from '../../lib/firebase'
import { logAuditEvent } from '../../lib/auditLog'
import { getAuthErrorMessage } from '../../lib/authErrors'
import { markActivityNow } from '../../lib/sessionExpiry'
import { signInWithGoogle, signInWithMicrosoft } from '../../lib/oauth'
import { showToast } from '../../lib/toast'
import { AuthLayout } from '../../components/auth/AuthLayout'
import { AuthField } from '../../components/auth/AuthField'
import { GoogleButton } from '../../components/auth/GoogleButton'
import { MicrosoftButton } from '../../components/auth/MicrosoftButton'
import { PasswordInput } from '../../components/auth/PasswordInput'
import { Alert } from '../../components/common/Alert'
import { useTranslation } from 'react-i18next'

const schema = z.object({
  email: z.string().min(1, 'auth.validation.emailRequired').email('auth.validation.emailInvalid'),
  password: z.string().min(1, 'auth.validation.passwordRequired'),
})

type FormValues = z.infer<typeof schema>

export function LoginPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const [formError, setFormError] = useState('')
  const [oauthLoading, setOauthLoading] = useState<'google' | 'microsoft' | null>(null)

  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? '/dashboard'

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const onSubmit = async (values: FormValues) => {
    setFormError('')
    markActivityNow()
    try {
      const credential = await signInWithEmailAndPassword(auth, values.email.trim(), values.password)
      await logAuditEvent(credential.user.uid, 'login', { provider: 'password' }).catch((error) => {
        console.warn('Failed to log login audit event', error)
      })
      showToast('success', t('auth.login.signedIn'), t('auth.login.welcomeBack'))
      navigate(from, { replace: true })
    } catch (error) {
      setFormError(getAuthErrorMessage(error))
    }
  }

  const handleOAuth = async (provider: 'google' | 'microsoft') => {
    setFormError('')
    setOauthLoading(provider)
    markActivityNow()
    try {
      if (provider === 'google') {
        const signedIn = await signInWithGoogle()
        if (!signedIn) return
      } else {
        const signedIn = await signInWithMicrosoft()
        if (!signedIn) return
      }
      showToast('success', t('auth.login.signedIn'), t('auth.login.welcomeBack'))
      navigate(from, { replace: true })
    } catch (error) {
      setFormError(getAuthErrorMessage(error))
    } finally {
      setOauthLoading(null)
    }
  }

  return (
    <AuthLayout>
      <div className="space-y-1.5">
        <h2 className="text-3xl font-semibold text-slate-900">{t('auth.login.title')}</h2>
        <p className="text-sm text-slate-500">
          {t('auth.tagline')}
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
        <AuthField
          label={t('auth.email')}
          type="email"
          autoComplete="email"
          placeholder={t('auth.emailPlaceholder')}
          error={errors.email?.message && t(errors.email.message)}
          {...register('email')}
        />

        <div className="space-y-2">
          <label htmlFor="password" className="text-sm font-medium text-slate-700">
            {t('auth.password')}
          </label>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            {...register('password')}
            placeholder={t('auth.passwordPlaceholderLogin')}
          />
          {errors.password && <p className="text-sm text-rose-600">{t(errors.password.message ?? '')}</p>}
          <div className="text-right">
            <Link to="/forgot-password" className="text-sm font-medium text-accent-600 hover:text-accent-700">
              {t('auth.login.forgot')}
            </Link>
          </div>
        </div>

        {formError && <Alert variant="error">{formError}</Alert>}

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-rail px-4 py-3 font-semibold text-white transition hover:bg-rail-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting && <Loader2 size={16} className="animate-spin" />}
          {isSubmitting ? t('auth.login.submitting') : t('auth.login.submit')}
        </button>
      </form>

      <div className="my-6 flex items-center gap-3">
        <div className="h-px flex-1 bg-slate-200" />
        <span className="text-xs uppercase tracking-wide text-slate-400">{t('auth.or')}</span>
        <div className="h-px flex-1 bg-slate-200" />
      </div>

      <div className="space-y-3">
        <GoogleButton
          onClick={() => handleOAuth('google')}
          disabled={oauthLoading !== null}
          label={t('auth.login.google')}
        />
        <MicrosoftButton
          onClick={() => handleOAuth('microsoft')}
          disabled={oauthLoading !== null}
          label={t('auth.login.microsoft')}
        />
      </div>

      <p className="mt-6 text-center text-sm text-slate-500">
        {t('auth.login.noAccount')}{' '}
        <Link to="/signup" className="font-medium text-accent-600 hover:text-accent-700">
          {t('auth.login.signUp')}
        </Link>
      </p>
    </AuthLayout>
  )
}
