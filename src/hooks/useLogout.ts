import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { signOut } from 'firebase/auth'
import { auth } from '../lib/firebase'
import { useAuth } from './useAuth'
import { logAuditEvent } from '../lib/auditLog'
import { logoutBackendSession } from '../lib/backendApi'
import { clearAllClientSession } from '../lib/sessionCleanup'
import { publishAuthEvent } from '../lib/authBroadcast'
import { showToast } from '../lib/toast'
import i18n from '../i18n'

interface LogoutOptions {
  redirectTo?: string
  toastVariant?: 'success' | 'info' | 'error'
  toastMessage?: string
}

export function useLogout() {
  const { currentUser, backendSessionToken } = useAuth()
  const navigate = useNavigate()

  return useCallback(
    async (opts: LogoutOptions = {}) => {
      // Clear the client-owned session synchronously. Network calls below are
      // advisory because backend JWTs are stateless, so they must never keep a
      // user signed in or delay the dashboard logout action.
      const sessionToken = backendSessionToken
      clearAllClientSession()

      if (currentUser) {
        void logAuditEvent(currentUser.uid, 'logout').catch((error) => {
          console.warn('Failed to log logout audit event', error)
        })
      }
      if (sessionToken) {
        void logoutBackendSession(sessionToken).catch((error) => {
          console.warn('Failed to clear backend session', error)
        })
      }

      // Sign the user out of every other open tab too.
      publishAuthEvent('logout')

      try {
        await signOut(auth)
      } catch (error) {
        showToast('error', i18n.t('logout.failed'), i18n.t('logout.tryAgain'))
        throw error
      }

      showToast(opts.toastVariant ?? 'success', opts.toastMessage ?? i18n.t('logout.done'))
      navigate(opts.redirectTo ?? '/login', { replace: true })
    },
    [currentUser, backendSessionToken, navigate],
  )
}
