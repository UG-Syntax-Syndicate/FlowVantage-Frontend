import { useState } from 'react'
import { sendEmailVerification } from 'firebase/auth'
import { MailWarning } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useLogout } from '../../hooks/useLogout'
import { getAuthErrorMessage } from '../../lib/authErrors'
import { showToast } from '../../lib/toast'
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog'
import { ResendCountdownRing } from '../common/ResendCountdownRing'
import { useTranslation } from 'react-i18next'
import { Trans } from 'react-i18next'

const RESEND_COOLDOWN_SECONDS = 60

export function EmailVerificationGateModal() {
  const { t } = useTranslation()
  const { currentUser, emailVerified } = useAuth()
  const logout = useLogout()
  const [cooldown, setCooldown] = useState(0)
  const [signingOut, setSigningOut] = useState(false)

  if (!currentUser || emailVerified) return null

  const handleResend = async () => {
    try {
      await sendEmailVerification(currentUser, { url: `${window.location.origin}/auth/action` })
      showToast('success', t('auth.verify.resentToast'))
      setCooldown(RESEND_COOLDOWN_SECONDS)
    } catch (caught) {
      showToast('error', getAuthErrorMessage(caught))
    }
  }

  const handleSignOut = async () => {
    setSigningOut(true)
    try {
      await logout()
    } catch {
      setSigningOut(false)
    }
  }

  return (
    <Dialog open>
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-sm"
        onEscapeKeyDown={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <div className="space-y-4 text-center">
          <ResendCountdownRing
            active={cooldown > 0}
            durationSeconds={RESEND_COOLDOWN_SECONDS}
            onComplete={() => setCooldown(0)}
          >
            <MailWarning size={26} strokeWidth={1.75} />
          </ResendCountdownRing>

          <DialogTitle className="text-xl font-semibold text-slate-900">{t('emailGate.title')}</DialogTitle>
          <p className="text-sm text-slate-500">
            <Trans
              i18nKey="emailGate.body"
              values={{ email: currentUser.email }}
              components={{ strong: <span className="font-medium text-slate-700" /> }}
            />
          </p>

          <button
            type="button"
            onClick={handleResend}
            disabled={cooldown > 0}
            className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {cooldown > 0 ? t('emailGate.resendIn', { seconds: cooldown }) : t('emailGate.resend')}
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="w-full text-sm font-medium text-slate-500 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {signingOut ? t('session.signingOut') : t('session.signOut')}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
