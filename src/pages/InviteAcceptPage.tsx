import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, Loader2, Mail, TriangleAlert, XCircle } from 'lucide-react'
import { Card, CardContent } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { useAcceptInvite } from '../hooks/useWorkspacesData'
import { useWorkspace } from '../hooks/useWorkspace'
import { useAuth } from '../hooks/useAuth'
import { useLogout } from '../hooks/useLogout'
import { fetchInvitePreview } from '../api/workspacesApi'
import { clearPendingInvite, rememberPendingInvite } from '../lib/pendingInvite'
import { useTranslation } from 'react-i18next'
import { Trans } from 'react-i18next'

/**
 * Where an invite link lands. Public, so a visitor sees who invited them, to
 * what, and which address to sign in with before being asked to. Someone
 * without an account goes through signup, verification and two-factor setup;
 * the token is remembered (lib/pendingInvite.ts) and the dashboard sends them
 * back here at the end of it.
 */
export function InviteAcceptPage() {
  const { t } = useTranslation()
  const { token = '' } = useParams<{ token: string }>()
  const navigate = useNavigate()
  const { currentUser, loading } = useAuth()
  const logout = useLogout()
  const acceptInvite = useAcceptInvite()
  const { setActiveWorkspaceId } = useWorkspace()
  const [acceptedProjectId, setAcceptedProjectId] = useState<string | null>(null)
  const [result, setResult] = useState<'accepted' | 'error' | null>(null)
  const [errorMessage, setErrorMessage] = useState('')

  const preview = useQuery({
    queryKey: ['invitePreview', token],
    queryFn: () => fetchInvitePreview(token),
    enabled: Boolean(token),
    retry: false,
  })

  const signedIn = Boolean(currentUser)
  useEffect(() => {
    if (!token) return
    // Signed out: keep it for after signup. Signed in: this page is the
    // destination, so the dashboard should stop sending them here.
    if (signedIn) clearPendingInvite()
    else rememberPendingInvite(token)
  }, [token, signedIn])

  const invite = preview.data
  const pending = invite?.status === 'pending'
  const signedInEmail = currentUser?.email?.toLowerCase() ?? null
  const wrongAccount = Boolean(signedIn && invite && signedInEmail && signedInEmail !== invite.email)
  const target = invite?.projectName
    ? t('invite.projectIn', { project: invite.projectName, workspace: invite.workspaceName ?? t('invite.theirWorkspace') })
    : (invite?.workspaceName ?? t('invite.aWorkspace'))

  async function handleAccept() {
    try {
      const accepted = await acceptInvite.mutateAsync(token)
      // Straight into the workspace they were invited to, rather than leaving
      // them in their own and wondering where the project went.
      if (accepted.workspaceId) setActiveWorkspaceId(accepted.workspaceId)
      setAcceptedProjectId(accepted.projectId ?? null)
      setResult('accepted')
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : t('invite.acceptFailed'))
      setResult('error')
    }
  }

  async function switchAccount() {
    await logout({ redirectTo: `/invite/${encodeURIComponent(token)}`, toastVariant: 'info', toastMessage: t('invite.signedOut') })
  }

  const authState = { from: { pathname: `/invite/${token}` } }

  let body: React.ReactNode
  if (loading || preview.isLoading) {
    body = <Loader2 size={32} className="animate-spin text-slate-400" />
  } else if (result === 'accepted') {
    body = (
      <>
        <CheckCircle2 size={40} strokeWidth={1.7} className="text-emerald-500" />
        <div>
          <p className="text-sm font-medium text-slate-800">{t('invite.youreIn')}</p>
          <p className="mt-1 text-sm text-slate-500">
            {invite?.workspaceOwnerName
              ? t('invite.joinedAs', { target, name: invite.workspaceName })
              : t('invite.joined', { target })}
          </p>
        </div>
        <Button
          type="button"
          onClick={() => navigate(acceptedProjectId ? `/dashboard/projects/${acceptedProjectId}` : '/dashboard')}
        >
          {acceptedProjectId ? t('invite.openProject') : t('common.goToDashboard')}
        </Button>
      </>
    )
  } else if (result === 'error' || preview.isError || (invite && !pending)) {
    const message =
      result === 'error'
        ? errorMessage
        : preview.isError
          ? t('invite.invalid')
          : invite?.status === 'accepted'
            ? t('invite.alreadyAccepted')
            : invite?.status === 'expired'
              ? t('invite.expired')
              : t('invite.withdrawn')
    body = (
      <>
        <XCircle size={40} strokeWidth={1.7} className="text-rose-500" />
        <div>
          <p className="text-sm font-medium text-slate-800">{t('invite.acceptFailedTitle')}</p>
          <p className="mt-1 text-sm text-slate-500">{message}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            clearPendingInvite()
            navigate(signedIn ? '/dashboard' : '/login')
          }}
        >
          {signedIn ? t('common.goToDashboard') : t('common.goToSignIn')}
        </Button>
      </>
    )
  } else {
    body = (
      <>
        <Mail size={40} strokeWidth={1.7} className="text-primary" />
        <div>
          <p className="text-sm font-medium text-slate-800">
            {invite?.inviterName
              ? t('invite.invitedBy', { name: invite.inviterName, target })
              : t('invite.invited', { target })}
          </p>
          {invite?.workspaceOwnerName && (
            <p className="mt-1 text-sm text-slate-500">
              {t('invite.owner')} <span className="font-medium text-slate-700">{invite.workspaceOwnerName}</span>
            </p>
          )}
          {invite?.email && (
            <p className="mt-1 text-sm text-slate-500">
              <Trans i18nKey="invite.forEmail" values={{ email: invite.email }} components={{ strong: <span className="font-medium text-slate-700" /> }} />
            </p>
          )}
        </div>

        {!signedIn ? (
          <div className="flex w-full flex-col gap-2">
            <Button type="button" onClick={() => navigate('/signup', { state: authState })}>
              {t('auth.signup.title')}
            </Button>
            <Button type="button" variant="outline" onClick={() => navigate('/login', { state: authState })}>
              {t('invite.haveAccount')}
            </Button>
            <p className="text-xs text-slate-400">{t('invite.useAddress', { email: invite?.email ?? t('invite.invitedAddress') })}</p>
          </div>
        ) : wrongAccount ? (
          <div className="flex w-full flex-col gap-3">
            <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-left text-xs text-amber-800">
              <TriangleAlert size={14} className="mt-0.5 shrink-0" />
              <span>
                {t('invite.wrongAccount', { current: currentUser?.email, invited: invite?.email })}
              </span>
            </div>
            <Button type="button" onClick={switchAccount}>
              {t('invite.switchAccount')}
            </Button>
          </div>
        ) : (
          <Button type="button" onClick={handleAccept} loading={acceptInvite.isPending} disabled={acceptInvite.isPending}>
            {t('invite.accept')}
          </Button>
        )}
      </>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <Card className="w-full max-w-sm">
        <CardContent className="flex flex-col items-center gap-4 py-8 text-center">{body}</CardContent>
      </Card>
    </div>
  )
}
