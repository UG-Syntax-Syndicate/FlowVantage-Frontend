import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { EASE_PREMIUM } from '../../lib/motion'
import { AuthHeroPanel } from './AuthHeroPanel'
import { LanguageSwitcher } from '../common/LanguageSwitcher'
import { useTranslation } from 'react-i18next'

interface AuthLayoutProps {
  children: ReactNode
}

export function AuthLayout({ children }: AuthLayoutProps) {
  const { t } = useTranslation()
  return (
    <main className="flex h-dvh w-full overflow-hidden bg-white">
      <div className="flex h-full min-h-0 w-full items-center justify-center overflow-y-auto p-5 sm:p-8 lg:w-1/2 lg:p-10">
        <div className="flex h-full max-h-full w-full max-w-md flex-col justify-between">
          <Link to="/" className="mb-6 lg:hidden">
            <img src="/flow-vantage-logo2.png" alt="Flow Vantage" className="h-9 w-9" />
          </Link>
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45, ease: EASE_PREMIUM }}
            className="mx-auto flex w-full flex-1 flex-col justify-center"
          >
            {children}
          </motion.div>
          <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-400">{t('auth.copyright')}</p>
            {/* Signed-out visitors need a way to pick a language too. Once
                they sign in, the language saved on their profile applies. */}
            <LanguageSwitcher id="auth-language-select" />
          </div>
        </div>
      </div>

      <div className="hidden h-full min-h-0 p-4 sm:p-6 lg:block lg:w-1/2 lg:p-8">
        <div className="h-full min-h-0 overflow-hidden rounded-3xl border border-slate-200 shadow-xl shadow-slate-900/10">
          <AuthHeroPanel />
        </div>
      </div>
    </main>
  )
}
