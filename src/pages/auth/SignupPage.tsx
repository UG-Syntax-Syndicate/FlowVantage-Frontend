import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth'
import { Building2, Loader2, UserRound } from 'lucide-react'
import { auth } from '../../lib/firebase'
import { logAuditEvent } from '../../lib/auditLog'
import { getAuthErrorMessage } from '../../lib/authErrors'
import { markActivityNow } from '../../lib/sessionExpiry'
import { signInWithGoogle, signInWithMicrosoft } from '../../lib/oauth'
import { setPendingAuthRedirect } from '../../lib/pendingAuthRedirect'
import { setPendingAccountType, type AccountType } from '../../lib/pendingAccountType'
import { showToast } from '../../lib/toast'
import { isPasswordStrong } from '../../lib/passwordStrength'
import { AuthLayout } from '../../components/auth/AuthLayout'
import { AuthField } from '../../components/auth/AuthField'
import { GoogleButton } from '../../components/auth/GoogleButton'
import { MicrosoftButton } from '../../components/auth/MicrosoftButton'
import { PasswordInput } from '../../components/auth/PasswordInput'
import { PasswordStrengthMeter } from '../../components/auth/PasswordStrengthMeter'
import { Alert } from '../../components/common/Alert'
import { useTranslation } from 'react-i18next'

/**
 * Signup stays deliberately short: name, email, password, and who the account
 * is for.
 *
 * Everything else - date of birth, address, nationality, work details - moves
 * to the onboarding wizard that runs after email verification. The reasoning is
 * conversion: every field in front of the account is a chance to lose someone,
 * and if they drop out here you lose the email too. A wizard afterwards runs
 * against an account that already exists, so partial answers are saved and
 * abandonment is recoverable.
 */
const schema = z
  .object({
    name: z.string().min(1, 'auth.validation.nameRequired'),
    email: z.string().min(1, 'auth.validation.emailRequired').email('auth.validation.emailInvalid'),
    password: z
      .string()
      .min(12, 'auth.validation.passwordLength')
      .refine(isPasswordStrong, 'auth.validation.passwordRules'),
    confirmPassword: z.string().min(1, 'auth.validation.confirmRequired'),
    accountType: z.enum(['personal', 'organization']),
    organizationName: z.string().optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'auth.validation.mismatch',
    path: ['confirmPassword'],
  })
  .refine((data) => data.accountType !== 'organization' || (data.organizationName ?? '').trim().length > 0, {
    message: 'auth.validation.orgNameRequired',
    path: ['organizationName'],
  })

type FormValues = z.infer<typeof schema>

const ACCOUNT_TYPES: { value: AccountType; label: string; description: string; Icon: typeof UserRound }[] = [
  { value: 'personal', label: 'auth.signup.personal', description: 'auth.signup.personalDescription', Icon: UserRound },
  {
    value: 'organization',
    label: 'auth.signup.organization',
    description: 'auth.signup.organizationDescription',
    Icon: Building2,
  },
]

export function SignupPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [formError, setFormError] = useState('')
  const [oauthLoading, setOauthLoading] = useState<'google' | 'microsoft' | null>(null)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { accountType: 'personal', organizationName: '' },
  })

  const password = watch('password', '')
  const accountType = watch('accountType')

  const onSubmit = async (values: FormValues) => {
    setFormError('')
    markActivityNow()
    try {
      setPendingAuthRedirect('/verify-email-pending')
      // Parked for the onboarding wizard, which is the first point at which a
      // backend session exists to create the organization with.
      setPendingAccountType({
        type: values.accountType,
        organizationName: values.accountType === 'organization' ? values.organizationName?.trim() : undefined,
      })

      const credential = await createUserWithEmailAndPassword(auth, values.email, values.password)
      await updateProfile(credential.user, { displayName: values.name })
      // No client-side profile doc to create anymore - POST /auth/login
      // (fired by AuthProvider's token-exchange effect right after this
      // resolves) upserts the backend user row with these same defaults.
      await logAuditEvent(credential.user.uid, 'account_created', {
        provider: 'password',
        accountType: values.accountType,
      }).catch((error) => {
        console.warn('Failed to log account-created audit event', error)
      })
      // Deliberately not sending the verification email here: PublicOnlyRoute
      // reacts to onAuthStateChanged and force-navigates to
      // /verify-email-pending as soon as createUserWithEmailAndPassword
      // above resolves - often before this line would even run - so this
      // component can already be unmounted by the time we get here. See
      // VerifyEmailPendingPage's mount effect, which sends it instead from a
      // destination that's guaranteed to still be mounted.
      navigate('/verify-email-pending', { replace: true })
    } catch (error) {
      setFormError(getAuthErrorMessage(error))
    }
  }

  const handleOAuth = async (provider: 'google' | 'microsoft') => {
    setFormError('')
    setOauthLoading(provider)
    markActivityNow()
    try {
      // The choice still applies: an OAuth signup goes through the same wizard.
      setPendingAccountType({
        type: accountType,
        organizationName: accountType === 'organization' ? watch('organizationName')?.trim() : undefined,
      })

      if (provider === 'google') {
        const signedIn = await signInWithGoogle()
        if (!signedIn) return
      } else {
        const signedIn = await signInWithMicrosoft()
        if (!signedIn) return
      }
      showToast('success', t('auth.signup.created'), t('auth.signup.welcome'))
      navigate('/setup-two-factor', { replace: true, state: { next: '/dashboard' } })
    } catch (error) {
      setFormError(getAuthErrorMessage(error))
    } finally {
      setOauthLoading(null)
    }
  }

  return (
    <AuthLayout>
      <div className="space-y-1.5">
        <h2 className="text-3xl font-semibold text-slate-900">{t('auth.signup.title')}</h2>
        <p className="text-sm text-slate-500">{t('auth.tagline')}</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
        <AuthField
          label={t('auth.signup.fullName')}
          autoComplete="name"
          placeholder={t('auth.signup.namePlaceholder')}
          error={errors.name?.message && t(errors.name.message)}
          {...register('name')}
        />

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
            autoComplete="new-password"
            {...register('password')}
            placeholder={t('auth.passwordPlaceholder')}
          />
          {errors.password && <p className="text-sm text-rose-600">{t(errors.password.message ?? '')}</p>}
          {/* The meter lists every rule and ticks them off as they are met, so
              the requirements are stated up front rather than discovered on a
              rejected submit. */}
          <PasswordStrengthMeter password={password} />
          {!password && (
            <p className="text-xs text-slate-400">
              {t('auth.signup.passwordHint')}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="confirmPassword" className="text-sm font-medium text-slate-700">
            {t('auth.confirmPassword')}
          </label>
          <PasswordInput
            id="confirmPassword"
            autoComplete="new-password"
            {...register('confirmPassword')}
            placeholder={t('auth.passwordPlaceholder')}
          />
          {errors.confirmPassword && <p className="text-sm text-rose-600">{t(errors.confirmPassword.message ?? '')}</p>}
        </div>

        {/* Asked here rather than later because it decides which workspace the
            account lands in - and so who owns the branding and the billing from
            the start. */}
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-slate-700">{t('auth.signup.whoFor')}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {ACCOUNT_TYPES.map((option) => {
              const selected = accountType === option.value
              return (
                <label
                  key={option.value}
                  className={`flex cursor-pointer gap-2.5 rounded-xl border p-3 transition ${
                    selected ? 'border-accent-400 bg-accent-50/60' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    value={option.value}
                    checked={selected}
                    onChange={() => setValue('accountType', option.value, { shouldValidate: true })}
                    className="sr-only"
                  />
                  <option.Icon
                    size={18}
                    strokeWidth={1.9}
                    className={`mt-0.5 shrink-0 ${selected ? 'text-accent-600' : 'text-slate-400'}`}
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-slate-800">{t(option.label)}</span>
                    <span className="block text-xs text-slate-500">{t(option.description)}</span>
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>

        {accountType === 'organization' && (
          <AuthField
            label={t('auth.signup.orgName')}
            placeholder={t('auth.signup.orgPlaceholder')}
            autoComplete="organization"
            hint={t('auth.signup.orgHint')}
            error={errors.organizationName?.message && t(errors.organizationName.message)}
            {...register('organizationName')}
          />
        )}

        {formError && <Alert variant="error">{formError}</Alert>}

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-rail px-4 py-3 font-semibold text-white transition hover:bg-rail-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting && <Loader2 size={16} className="animate-spin" />}
          {isSubmitting ? t('auth.signup.submitting') : t('auth.signup.submit')}
        </button>
      </form>

      <div className="my-6 flex items-center gap-3">
        <div className="h-px flex-1 bg-slate-200" />
        <span className="text-xs tracking-wide text-slate-400 uppercase">{t('auth.or')}</span>
        <div className="h-px flex-1 bg-slate-200" />
      </div>

      <div className="space-y-3">
        <GoogleButton onClick={() => handleOAuth('google')} disabled={oauthLoading !== null} label={t('auth.signup.google')} />
        <MicrosoftButton
          onClick={() => handleOAuth('microsoft')}
          disabled={oauthLoading !== null}
          label={t('auth.signup.microsoft')}
        />
      </div>

      <p className="mt-6 text-center text-sm text-slate-500">
        {t('auth.signup.haveAccount')}{' '}
        <Link to="/login" className="font-medium text-accent-600 hover:text-accent-700">
          {t('auth.login.submit')}
        </Link>
      </p>
    </AuthLayout>
  )
}
