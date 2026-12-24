import { useState } from 'react'
import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Card, CardContent } from '../../../components/ui/card'
import { TimeZoneCombobox } from '../../../components/common/TimeZoneCombobox'
import { useAuth } from '../../../hooks/useAuth'
import { currentLocale, SUPPORTED_LANGUAGES } from '../../../i18n'
import { useChangeLanguage } from '../../../i18n/useLanguagePreference'
import { updateBackendProfile } from '../../../lib/backendApi'
import { detectTimezone } from '../../../lib/locales'
import { formatMoneyMinor } from '../../../lib/money'
import { showToast } from '../../../lib/toast'

export function LanguageRegionTab() {
  const { t, i18n } = useTranslation()
  const changeLanguage = useChangeLanguage()
  const { userProfile, backendSessionToken, refreshUserProfile } = useAuth()
  const [savingTimezone, setSavingTimezone] = useState(false)
  const currentLang = i18n.resolvedLanguage ?? 'en'
  const timezone = userProfile?.timezone ?? detectTimezone()

  const handleTimezoneChange = async (next: string) => {
    if (!backendSessionToken || next === userProfile?.timezone) return
    setSavingTimezone(true)
    try {
      await updateBackendProfile(backendSessionToken, { timezone: next })
      await refreshUserProfile()
      showToast('success', t('languageRegion.timezoneSaved'))
    } catch {
      showToast('error', t('languageRegion.timezoneSaveFailed'))
    } finally {
      setSavingTimezone(false)
    }
  }

  const now = new Date()
  const locale = currentLocale()

  return (
    <Card>
      <CardContent className="space-y-8">
        <section className="space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{t('languageRegion.languageTitle')}</h2>
            <p className="text-sm text-slate-500">{t('languageRegion.languageDescription')}</p>
          </div>
          <div role="radiogroup" aria-label={t('common.language')} className="grid max-w-xl gap-2 sm:grid-cols-2">
            {SUPPORTED_LANGUAGES.map((lang) => {
              const selected = lang.code === currentLang
              return (
                <button
                  key={lang.code}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  lang={lang.code}
                  onClick={() => void changeLanguage(lang.code)}
                  className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
                    selected
                      ? 'border-primary bg-primary/5 text-primary'
                      : 'border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {lang.label}
                  {selected && <Check size={16} strokeWidth={2.2} aria-hidden="true" />}
                </button>
              )
            })}
          </div>
        </section>

        <section className="space-y-4 border-t border-slate-100 pt-8">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{t('languageRegion.timezoneTitle')}</h2>
            <p className="text-sm text-slate-500">{t('languageRegion.timezoneDescription')}</p>
          </div>
          <div className="max-w-sm">
            <TimeZoneCombobox
              value={timezone}
              onChange={(next) => void handleTimezoneChange(next)}
              disabled={savingTimezone || !backendSessionToken}
            />
          </div>
        </section>

        <section className="space-y-3 border-t border-slate-100 pt-8">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{t('languageRegion.formatTitle')}</h2>
            <p className="text-sm text-slate-500">{t('languageRegion.formatDescription')}</p>
          </div>
          <dl className="grid max-w-md grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            <dt className="text-slate-500">{t('languageRegion.formatDate')}</dt>
            <dd className="text-slate-800">{now.toLocaleDateString(locale, { dateStyle: 'full' })}</dd>
            <dt className="text-slate-500">{t('languageRegion.formatTime')}</dt>
            <dd className="text-slate-800">{now.toLocaleTimeString(locale, { timeStyle: 'short' })}</dd>
            <dt className="text-slate-500">{t('languageRegion.formatNumber')}</dt>
            <dd className="text-slate-800">{formatMoneyMinor(123456789)}</dd>
          </dl>
        </section>
      </CardContent>
    </Card>
  )
}
