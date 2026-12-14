import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { getRedirectResult, onAuthStateChanged, signOut, type User } from 'firebase/auth'
import { auth } from '../lib/firebase'
import { logAuditEvent } from '../lib/auditLog'
import {
  exchangeFirebaseSession,
  ApiError,
  fetchBackendMe,
  logoutBackendSession,
  registerSessionRefresher,
  type BackendSessionUser,
} from '../lib/backendApi'
import {
  clearBackendSessionToken,
  readBackendSessionToken,
  storeBackendSessionToken,
} from '../lib/backendSession'
import { clearAllClientSession } from '../lib/sessionCleanup'
import { identifyUser, reportError } from '../lib/observability'
import { isIdleExpired, markActivityNow } from '../lib/sessionExpiry'
import { publishAuthEvent, subscribeAuthEvent } from '../lib/authBroadcast'
import { mapWorkspace, type WorkspaceRow } from '../api/workspacesApi'
import { queryKeys } from '../lib/queryClient'
import { AuthContext, type TwoFactorChallenge } from './AuthContext'
import type { UserProfile } from '../types/user'
import { DEFAULT_NOTIFICATION_PREFERENCES } from '../lib/constants'

const VERIFICATION_POLL_MS = 5000

/** Maps the backend's session-user shape (GET/PATCH /auth/me) to the app's UserProfile — replaces the old Firestore users/{uid} document shape. */
function mapBackendUserToProfile(user: BackendSessionUser): UserProfile {
  return {
    id: user.uid,
    name: user.name ?? '',
    email: user.email,
    role: (user.role as UserProfile['role']) ?? 'owner',
    authProvider: (user.authProvider as UserProfile['authProvider']) ?? 'password',
    photoURL: user.picture,
    // Now actually carried by GET /auth/me. This was hardcoded to null, a
    // leftover from the Firestore era when the backend had no created_at to
    // give.
    createdAt: user.createdAt ?? null,
    notificationPreferences: user.notificationPreferences ?? DEFAULT_NOTIFICATION_PREFERENCES,

    // The extended profile. Defaulted to null rather than left undefined,
    // because the session-exchange response does not include these - the
    // server serves them from a fresh read instead of inflating the session
    // JWT with them - so a profile mapped from that payload must still have
    // the shape every consumer expects.
    dateOfBirth: user.dateOfBirth ?? null,
    age: user.age ?? null,
    nationality: user.nationality ?? null,
    phone: user.phone ?? null,
    addressLine1: user.addressLine1 ?? null,
    addressLine2: user.addressLine2 ?? null,
    city: user.city ?? null,
    region: user.region ?? null,
    postalCode: user.postalCode ?? null,
    country: user.country ?? null,
    jobTitle: user.jobTitle ?? null,
    company: user.company ?? null,
    teamSize: user.teamSize ?? null,
    timezone: user.timezone ?? null,
    locale: user.locale ?? null,
    profileCompletedAt: user.profileCompletedAt ?? null,
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null)
  const [authResolved, setAuthResolved] = useState(false)
  const [backendSessionToken, setBackendSessionToken] = useState<string | null>(readBackendSessionToken)
  const [emailVerified, setEmailVerified] = useState(false)
  const [twoFactorChallenge, setTwoFactorChallenge] = useState<TwoFactorChallenge | null>(null)
  const [sessionExpired, setSessionExpired] = useState(false)

  useEffect(() => {
    getRedirectResult(auth).then(async (result) => {
      if (!result) return
      markActivityNow()
      const providerId =
        result.providerId === 'microsoft.com' ? 'microsoft.com' : 'google.com'
      await logAuditEvent(result.user.uid, 'login', { provider: providerId })
    }).catch(() => {
      // Ignore redirect-result errors; the user simply lands signed out.
    })
  }, [])

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      // A persisted Firebase session that has already outlived the inactivity
      // window must not silently sign the user back in on a fresh tab — treat
      // it as expired before any protected route can render.
      if (user && isIdleExpired()) {
        const staleToken = readBackendSessionToken()
        clearAllClientSession()
        setBackendSessionToken(null)
        setTwoFactorChallenge(null)
        setSessionExpired(true)
        setAuthResolved(true)
        publishAuthEvent('expired')
        if (staleToken) {
          void logoutBackendSession(staleToken).catch(() => {})
        }
        void signOut(auth).catch(() => {})
        return
      }

      setCurrentUser(user)
      setAuthResolved(true)
      setEmailVerified(user?.emailVerified ?? false)
      if (user) {
        setSessionExpired(false)
      } else {
        // Covers any path that lands here with no user — including one
        // Firebase itself ends outside our own logout/expiry flows — so a
        // stale lastActivityAt can never survive into the next sign-in.
        setUserProfile(null)
        clearAllClientSession()
        setBackendSessionToken(null)
        setTwoFactorChallenge(null)
      }
    })

    return unsubscribe
  }, [])

  // Cross-tab logout / expiry. Firebase propagates the raw signed-out state
  // between tabs on its own, but not the reason — this carries it so every tab
  // clears the backend token and shows the right screen.
  useEffect(() => {
    return subscribeAuthEvent((event) => {
      clearAllClientSession()
      setBackendSessionToken(null)
      setTwoFactorChallenge(null)
      if (event.type === 'expired') {
        setSessionExpired(true)
      }
      void signOut(auth).catch(() => {
        // Firebase's own persistence listener will still settle other tabs.
      })
    })
  }, [])

  // Polls Firebase for a fresh emailVerified flag while the signed-in user is
  // unverified. `user.reload()` mutates the existing User instance in place
  // and does not re-fire onAuthStateChanged, so this tracks a plain boolean
  // instead of relying on the currentUser object reference to change.
  useEffect(() => {
    if (!currentUser || emailVerified) return

    let cancelled = false

    const checkVerified = async () => {
      try {
        await auth.currentUser?.reload()
      } catch {
        return
      }
      if (cancelled) return
      if (auth.currentUser?.emailVerified) {
        setEmailVerified(true)
      }
    }

    const interval = window.setInterval(checkVerified, VERIFICATION_POLL_MS)
    const handleFocus = () => {
      if (document.visibilityState === 'visible') checkVerified()
    }
    document.addEventListener('visibilitychange', handleFocus)
    window.addEventListener('focus', checkVerified)

    return () => {
      cancelled = true
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', handleFocus)
      window.removeEventListener('focus', checkVerified)
    }
  }, [currentUser, emailVerified])

  // Replaces the old Firestore users/{uid} onSnapshot listener: there's no
  // realtime push from the backend, so the profile is (re)fetched whenever a
  // backend session becomes available, and callers that mutate it (name,
  // avatar, notification prefs) call refreshUserProfile() below afterward.
  useEffect(() => {
    if (!backendSessionToken) {
      setUserProfile(null)
      return
    }

    let cancelled = false

    fetchBackendMe(backendSessionToken)
      .then((user) => {
        if (!cancelled) setUserProfile(mapBackendUserToProfile(user))
      })
      .catch((error) => {
        console.warn('Failed to load user profile', error)
      })

    return () => {
      cancelled = true
    }
  }, [backendSessionToken])

  /**
   * Mints a replacement backend session for the already-signed-in Firebase
   * user, and returns its token.
   *
   * Registered with backendApi so that any request which comes back 401 can
   * recover in place. The backend deletes a session row once its inactivity
   * window lapses, so a token can die while the Firebase sign-in is still
   * perfectly valid - and the exchange effect below is keyed on `currentUser`,
   * which does not change when that happens. Without this hook the app had no
   * path back to a working session short of a page reload.
   *
   * Returns null when re-authentication cannot help (signed out, or the account
   * needs a 2FA code first), which tells the caller to surface the original 401
   * rather than retry.
   */
  const refreshBackendSession = useCallback(async (): Promise<string | null> => {
    const user = auth.currentUser
    if (!user) return null

    try {
      const idToken = await user.getIdToken(true)
      const result = await exchangeFirebaseSession(idToken)

      if (result.status === 'requiresTwoFactor') {
        clearBackendSessionToken()
        setBackendSessionToken(null)
        setTwoFactorChallenge({ userId: result.userId, challenge: result.challenge })
        return null
      }

      storeBackendSessionToken(result.sessionToken)
      setBackendSessionToken(result.sessionToken)
      setTwoFactorChallenge(null)
      return result.sessionToken
    } catch (error) {
      reportError(error, {
        source: 'auth.sessionRefresh',
        detail: 'Re-authentication after a 401 failed; the original error will surface to the caller',
      })
      return null
    }
  }, [])

  useEffect(() => {
    registerSessionRefresher(refreshBackendSession)
    return () => registerSessionRefresher(null)
  }, [refreshBackendSession])

  // Tags reports with the uid, so a fault can be traced to an account. Uid only
  // - no email or name - since the PRD commits to GDPR-compliant handling and
  // the uid is enough to correlate without sending personal data off-site.
  useEffect(() => {
    identifyUser(currentUser?.uid ?? null)
  }, [currentUser])

  const refreshUserProfile = useCallback(async () => {
    if (!backendSessionToken) return
    try {
      const user = await fetchBackendMe(backendSessionToken)
      setUserProfile(mapBackendUserToProfile(user))
    } catch (error) {
      console.warn('Failed to refresh user profile', error)
    }
  }, [backendSessionToken])

  useEffect(() => {
    if (!currentUser) {
      clearBackendSessionToken()
      setBackendSessionToken(null)
      setTwoFactorChallenge(null)
      return
    }

    let cancelled = false

    // Force a fresh token instead of Firebase's cached one: right after
    // signup this effect can fire before/while the client's follow-up
    // updateProfile(displayName) call lands, and an unforced token would
    // deterministically still carry the pre-signup (nameless) claims -
    // forcing at least gives it a chance of picking up the real name on this
    // first exchange. The backend falls back gracefully either way and
    // re-syncs the name from a later token (e.g. the next login).
    currentUser
      .getIdToken(true)
      .then((idToken) => exchangeFirebaseSession(idToken))
      .then((result) => {
        if (cancelled || auth.currentUser?.uid !== currentUser.uid) return

        if (result.status === 'requiresTwoFactor') {
          clearBackendSessionToken()
          setBackendSessionToken(null)
          setTwoFactorChallenge({ userId: result.userId, challenge: result.challenge })
          return
        }

        // Seed the workspace list the exchange already returned, before the
        // token is published. useWorkspaces then resolves from cache instead
        // of starting a second round trip that everything else waits behind:
        // WorkspaceProvider needs the list to pick an active workspace, and
        // every project/task/contact/note query is gated on that id. Without
        // this the dashboard sat through two full round trips before it could
        // ask for any data at all.
        //
        // Guarded, not assumed: a backend that predates this still omits the
        // field, and useWorkspaces just fetches as before.
        if (result.workspaces) {
          queryClient.setQueryData(
            queryKeys.workspaces,
            (result.workspaces as WorkspaceRow[]).map(mapWorkspace),
          )
        }

        storeBackendSessionToken(result.sessionToken)
        setBackendSessionToken(result.sessionToken)
        setTwoFactorChallenge(null)
      })
      .catch((error) => {
        // Reported, not merely logged. This exchange provisions the user's row
        // and their personal workspace, so a failure here is the difference
        // between a working account and one with no workspace at all - it was a
        // bare console.warn, which is precisely why that bug went unnoticed in
        // production. GET /workspaces now provisions on read as a second line
        // of defence, but this failing still means something is wrong
        // (unreachable backend, unlisted CORS origin, rate limit).
        reportError(error, {
          source: 'auth.sessionExchange',
          uid: currentUser.uid,
          detail: 'Firebase token could not be exchanged for a backend session',
        })
        if (!cancelled && auth.currentUser?.uid === currentUser.uid) {
          clearBackendSessionToken()
          setBackendSessionToken(null)
          // 401: the backend refused the sign-in itself (too old - see
          // SESSION_MAX_SIGNIN_AGE_HOURS), so staying signed in to Firebase
          // would only leave the app half-signed-in. Back to the login page.
          if (error instanceof ApiError && error.status === 401) {
            clearAllClientSession()
            setTwoFactorChallenge(null)
            setSessionExpired(true)
            publishAuthEvent('expired')
            void signOut(auth).catch(() => {})
          }
        }
      })

    return () => {
      cancelled = true
    }
  }, [currentUser, queryClient])

  const resolveTwoFactorChallenge = useCallback((sessionToken: string) => {
    markActivityNow()
    storeBackendSessionToken(sessionToken)
    setBackendSessionToken(sessionToken)
    setTwoFactorChallenge(null)
  }, [])

  const cancelTwoFactorChallenge = useCallback(async () => {
    // There is no valid backend session without completing the challenge, so
    // the only correct way to back out is a full sign-out.
    setTwoFactorChallenge(null)
    clearAllClientSession()
    publishAuthEvent('logout')
    await signOut(auth)
  }, [])

  /**
   * Signs out due to inactivity, same security boundary as a normal logout
   * (clears the backend session, signs out of Firebase), but deliberately
   * does not navigate or toast — ProtectedRoute shows a blocking "session
   * expired" screen in place instead, until the user acknowledges it.
   */
  const expireSession = useCallback(async () => {
    const sessionToken = backendSessionToken ?? readBackendSessionToken()
    clearAllClientSession()
    setBackendSessionToken(null)
    setTwoFactorChallenge(null)

    if (sessionToken) {
      void logoutBackendSession(sessionToken).catch((error) => {
        console.warn('Failed to clear backend session', error)
      })
    }

    // Tell other tabs so they show the "session expired" screen too.
    publishAuthEvent('expired')
    setSessionExpired(true)

    try {
      await signOut(auth)
    } catch (error) {
      console.warn('Failed to sign out after idle timeout', error)
    }
  }, [backendSessionToken])

  /**
   * Called right before navigating to /login from the "session expired"
   * screen. expireSession() already kicked off signOut() when the timeout
   * fired, but that's fire-and-forget from the timer's perspective — if the
   * user clicks through before it's actually finished, currentUser would
   * still be truthy for a moment and PublicOnlyRoute would bounce /login
   * straight back to /dashboard. Re-awaiting signOut() here (a harmless
   * no-op if it already completed) guarantees currentUser is really null
   * before we clear the flag and let the caller navigate.
   */
  const acknowledgeSessionExpired = useCallback(async () => {
    try {
      await signOut(auth)
    } catch (error) {
      console.warn('Failed to confirm sign-out before re-login', error)
    }
    setSessionExpired(false)
  }, [])

  const loading = !authResolved

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        userProfile,
        refreshUserProfile,
        loading,
        backendSessionToken,
        emailVerified,
        twoFactorChallenge,
        resolveTwoFactorChallenge,
        cancelTwoFactorChallenge,
        sessionExpired,
        expireSession,
        acknowledgeSessionExpired,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
