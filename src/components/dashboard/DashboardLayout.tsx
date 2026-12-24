import { useEffect } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Menu } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useSessionTimeout } from '../../hooks/useSessionTimeout'
import { useRealtimeSync } from '../../hooks/useRealtimeSync'
import { useNotificationToasts } from '../../hooks/useNotificationToasts'
import { readPendingInvite } from '../../lib/pendingInvite'
import { Sidebar } from './Sidebar'
import { EmailVerificationGateModal } from './EmailVerificationGateModal'
import { TwoFactorChallengeModal } from './TwoFactorChallengeModal'
import { SessionWarningModal } from './SessionWarningModal'
import { SessionExpiredScreen } from './SessionExpiredScreen'
import { SidebarProvider, useSidebar } from '../animate-ui/components/radix/sidebar'

function MobileHeader() {
  const { t } = useTranslation()
  const { toggleSidebar } = useSidebar()

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-white px-4 lg:hidden">
      <button
        type="button"
        onClick={toggleSidebar}
        title={t('nav.openMenu')}
        aria-label={t('nav.openMenu')}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
      >
        <Menu size={20} strokeWidth={1.9} />
      </button>
      <img src="/flow-vantage-logo2.png" alt="Flow Vantage" className="h-7 w-7" />
    </header>
  )
}

/** Back to an invite opened before signing up; see lib/pendingInvite.ts. */
function useResumePendingInvite() {
  const navigate = useNavigate()
  useEffect(() => {
    const token = readPendingInvite()
    if (token) navigate(`/invite/${encodeURIComponent(token)}`, { replace: true })
  }, [navigate])
}

export function DashboardLayout() {
  const { phase, secondsRemaining, stayActive } = useSessionTimeout()
  const { twoFactorChallenge, sessionExpired } = useAuth()
  useRealtimeSync()
  useNotificationToasts()
  useResumePendingInvite()

  let gateModal: React.ReactNode = <EmailVerificationGateModal />
  if (sessionExpired) {
    gateModal = <SessionExpiredScreen />
  } else if (twoFactorChallenge) {
    gateModal = <TwoFactorChallengeModal />
  } else if (phase === 'warning') {
    gateModal = <SessionWarningModal secondsRemaining={secondsRemaining} onStayActive={stayActive} />
  }

  return (
    <SidebarProvider
      className="h-screen w-full bg-surface"
      style={{ '--sidebar-width': '257px' } as React.CSSProperties}
    >
      {gateModal}
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileHeader />
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </SidebarProvider>
  )
}
