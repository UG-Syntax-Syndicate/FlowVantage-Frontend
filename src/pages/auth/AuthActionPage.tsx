import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { applyActionCode, confirmPasswordReset, verifyPasswordResetCode } from 'firebase/auth'
import { Loader2, MailCheck } from 'lucide-react'
import { auth } from '../../lib/firebase'
import { getAuthErrorMessage } from '../../lib/authErrors'
import { showToast } from '../../lib/toast'
import { AuthLayout } from '../../components/auth/AuthLayout'
import { AuthLoadingOverlay } from '../../components/auth/AuthLoadingOverlay'
import { Alert } from '../../components/common/Alert'
import { useTranslation } from 'react-i18next'
import i18n from '../../i18n'

const resetSchema = z.object({
  password: z.string().min(12, 'auth.validation.passwordLength'),
  confirmPassword: z.string().min(1, 'auth.validation.confirmRequired'),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'auth.validation.mismatch',
  path: ['confirmPassword'],
})

type ResetFormValues = z.infer<typeof resetSchema>

type Status = 'checking' | 'ready-to-reset' | 'reset-complete' | 'email-verified' | 'error'

const EMAIL_VERIFIED_REDIRECT_DELAY_MS = 1800

export function AuthActionPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const mode = searchParams.get('mode')
  const oobCode = searchParams.get('oobCode')

  const [status, setStatus] = useState<Status>('checking')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const hasRunRef = useRef(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetFormValues>({ resolver: zodResolver(resetSchema) })

  useEffect(() => {
    // oobCode is single-use - applyActionCode/verifyPasswordResetCode fail
    // (as a stale-code error) if called on it twice. Guard with a ref rather
    // than relying on effect deps, since React 18 StrictMode's dev-only
    // mount->cleanup->mount would otherwise run this a second time with the
    // exact same code and flip a just-succeeded verification to 'error'.
    if (hasRunRef.current) return
    hasRunRef.current = true

    async function run() {
      if (!oobCode) {
        setError(i18n.t('auth.action.missingInfo'))
        setStatus('error')
        return
      }

      try {
        if (mode === 'resetPassword') {
          const targetEmail = await verifyPasswordResetCode(auth, oobCode)
          setEmail(targetEmail)
          setStatus('ready-to-reset')
        } else if (mode === 'verifyEmail') {
          await applyActionCode(auth, oobCode)
          await auth.currentUser?.reload()
          setStatus('email-verified')
        } else {
          setError(i18n.t('auth.action.unrecognized'))
          setStatus('error')
        }
      } catch (caught) {
        setError(getAuthErrorMessage(caught))
        setStatus('error')
      }
    }

    run()
  }, [mode, oobCode])

  useEffect(() => {
    if (status === 'reset-complete') {
      showToast('success', i18n.t('auth.action.passwordUpdatedToast'))
    } else if (status === 'email-verified') {
      showToast('success', i18n.t('auth.emailVerifiedToast'))
      // Brief delay so the confirmation is actually seen before navigating
      // away, rather than leaving the user to click "Sign in" manually.
      const timer = window.setTimeout(() => {
        navigate('/login', { replace: true })
      }, EMAIL_VERIFIED_REDIRECT_DELAY_MS)
      return () => window.clearTimeout(timer)
    }
  }, [status, navigate])

  const onSubmitReset = async (values: ResetFormValues) => {
    if (!oobCode) return
    try {
      await confirmPasswordReset(auth, oobCode, values.password)
      setStatus('reset-complete')
    } catch (caught) {
      setError(getAuthErrorMessage(caught))
      setStatus('error')
    }
  }

  if (status === 'checking') {
    return <AuthLoadingOverlay />
  }

  return (
    <AuthLayout>
      {status === 'error' && (
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold text-slate-900">{t('auth.action.invalidTitle')}</h2>
          <Alert variant="error">{error}</Alert>
          <div className="flex gap-3">
            <Link
              to="/forgot-password"
              className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t('auth.action.requestNew')}
            </Link>
            <Link
              to="/login"
              className="flex-1 rounded-xl bg-rail px-4 py-3 text-center text-sm font-semibold text-white hover:bg-rail-hover"
            >
              {t('auth.backToSignIn')}
            </Link>
          </div>
        </div>
      )}

      {status === 'ready-to-reset' && (
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold text-slate-900">{t('auth.action.chooseTitle')}</h2>
          <p className="text-sm text-slate-500">{t('auth.action.resettingFor', { email })}</p>
          <form onSubmit={handleSubmit(onSubmitReset)} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="password" className="text-sm font-medium text-slate-700">
                {t('auth.action.newPassword')}
              </label>
              <input
                id="password"
                type="password"
                autoComplete="new-password"
                {...register('password')}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-slate-900 outline-none transition focus:border-accent-400 focus:ring-2 focus:ring-accent-100"
              />
              {errors.password && <p className="text-sm text-rose-600">{t(errors.password.message ?? '')}</p>}
            </div>
            <div className="space-y-2">
              <label htmlFor="confirmPassword" className="text-sm font-medium text-slate-700">
                {t('auth.action.confirmNewPassword')}
              </label>
              <input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                {...register('confirmPassword')}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-slate-900 outline-none transition focus:border-accent-400 focus:ring-2 focus:ring-accent-100"
              />
              {errors.confirmPassword && (
                <p className="text-sm text-rose-600">{t(errors.confirmPassword.message ?? '')}</p>
              )}
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-rail px-4 py-3 font-semibold text-white transition hover:bg-rail-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting && <Loader2 size={16} className="animate-spin" />}
              {isSubmitting ? t('common.saving') : t('auth.action.save')}
            </button>
          </form>
        </div>
      )}

      {status === 'reset-complete' && (
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold text-slate-900">{t('auth.action.updatedTitle')}</h2>
          <Alert variant="success">{t('auth.action.updatedBody')}</Alert>
          <Link
            to="/login"
            className="block w-full rounded-xl bg-rail px-4 py-3 text-center text-sm font-semibold text-white hover:bg-rail-hover"
          >
            {t('auth.backToSignIn')}
          </Link>
        </div>
      )}

      {status === 'email-verified' && (
        <div className="space-y-4 text-center">
          <div className="flex justify-center text-slate-900">
            <MailCheck size={40} strokeWidth={1.5} />
          </div>
          <h2 className="text-2xl font-semibold text-slate-900">{t('auth.action.verifiedTitle')}</h2>
          <p className="text-sm text-slate-500">{t('auth.action.verifiedBody')}</p>
          <Link
            to="/login"
            className="block w-full rounded-xl bg-rail px-4 py-3 text-center text-sm font-semibold text-white hover:bg-rail-hover"
          >
            {t('auth.login.submit')}
          </Link>
        </div>
      )}
    </AuthLayout>
  )
}
