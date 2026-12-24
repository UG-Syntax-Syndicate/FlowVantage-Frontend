import { Globe } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { isSupportedLanguage, SUPPORTED_LANGUAGES } from '../../i18n'
import { useChangeLanguage } from '../../i18n/useLanguagePreference'

interface LanguageSwitcherProps {
  /** Distinguishes several switchers on one page, since the label is tied by id. */
  id?: string
  className?: string
}

export function LanguageSwitcher({ id = 'app-language-select', className = '' }: LanguageSwitcherProps) {
  const { i18n, t } = useTranslation()
  const changeLanguage = useChangeLanguage()
  const currentLang = i18n.resolvedLanguage ?? 'en'

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <Globe size={16} className="shrink-0 text-slate-400" aria-hidden="true" />
      <label htmlFor={id} className="sr-only">
        {t('common.language')}
      </label>
      <select
        id={id}
        value={currentLang}
        onChange={(e) => {
          if (isSupportedLanguage(e.target.value)) void changeLanguage(e.target.value)
        }}
        className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-sm text-slate-700 outline-none focus:border-primary"
      >
        {SUPPORTED_LANGUAGES.map((lang) => (
          // Each language is named in itself, so someone who cannot read the
          // current UI language can still find their own.
          <option key={lang.code} value={lang.code} lang={lang.code}>
            {lang.label}
          </option>
        ))}
      </select>
    </div>
  )
}
