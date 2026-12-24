import { useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../hooks/useAuth'
import { updateBackendProfile } from '../lib/backendApi'
import { showToast } from '../lib/toast'
import { currentLocale, languageOfLocale, type SupportedLanguage } from './index'

/**
 * Switches the UI language and, when signed in, saves it to the profile's
 * `locale` so the choice follows the person to other devices. The switch
 * itself never waits on the network: a failed save is reported, but the
 * language still changes on this device.
 */
export function useChangeLanguage() {
  const { i18n, t } = useTranslation()
  const { backendSessionToken, refreshUserProfile } = useAuth()

  return useCallback(
    async (code: SupportedLanguage) => {
      await i18n.changeLanguage(code)
      if (!backendSessionToken) return
      try {
        await updateBackendProfile(backendSessionToken, { locale: currentLocale() })
        await refreshUserProfile()
      } catch {
        showToast('error', t('language.saveFailed'), t('language.saveFailedHint'))
      }
    },
    [i18n, t, backendSessionToken, refreshUserProfile],
  )
}

/**
 * Applies the language saved on the profile once it loads.
 *
 * The profile is the source of truth across devices: every explicit change
 * goes through useChangeLanguage, which writes it there, so a profile locale
 * that differs from this device's means the person chose it elsewhere.
 * Runs only when the saved locale changes, so it cannot fight a switch the
 * person just made on this device.
 */
export function useApplyProfileLanguage() {
  const { i18n } = useTranslation()
  const { userProfile } = useAuth()
  const savedLanguage = languageOfLocale(userProfile?.locale)

  useEffect(() => {
    if (savedLanguage && savedLanguage !== i18n.resolvedLanguage) {
      void i18n.changeLanguage(savedLanguage)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deliberately keyed on the saved value only
  }, [savedLanguage])
}

/** Renders nothing; mounts useApplyProfileLanguage inside the auth provider. */
export function ProfileLanguageSync() {
  useApplyProfileLanguage()
  return null
}
