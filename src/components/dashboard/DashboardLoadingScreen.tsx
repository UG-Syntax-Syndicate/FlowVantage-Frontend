import { Link } from 'react-router-dom'
import { BrandedLoadingOverlay } from '../common/BrandedLoadingOverlay'
import { useLoadingTimeout } from '../../hooks/useLoadingTimeout'
import { useTranslation } from 'react-i18next'

export function DashboardLoadingScreen() {
  const { t } = useTranslation()
  const timedOut = useLoadingTimeout(true)

  return (
    <div className="flex h-screen w-full bg-white">
      <div className="hidden w-[64px] shrink-0 bg-rail lg:block" />
      <div className="relative flex min-w-0 flex-1 flex-col">
        <div className="h-16 shrink-0 border-b border-slate-100" />
        {timedOut ? (
          <div className="flex flex-1 items-center justify-center">
            <div className="mx-4 w-full max-w-xs rounded-2xl border border-slate-200 p-5 text-center shadow-lg">
              <p className="text-sm font-medium text-slate-900">{t('common.takingLonger')}</p>
              <p className="mt-1 text-sm text-slate-500">{t('common.checkConnection')}</p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="mt-4 w-full rounded-xl bg-accent-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-600"
              >
                {t('common.reload')}
              </button>
              <Link
                to="/login"
                className="mt-2 block text-sm font-medium text-accent-600 hover:text-accent-700"
              >
                {t('auth.backToSignIn')}
              </Link>
            </div>
          </div>
        ) : (
          <BrandedLoadingOverlay />
        )}
      </div>
    </div>
  )
}
