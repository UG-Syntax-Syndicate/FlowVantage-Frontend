import { Globe } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { SUPPORTED_LANGUAGES } from '../../i18n/index'

export function LanguageSwitcher() {
  const { i18n, t } = useTranslation()
  const currentLang = i18n.resolvedLanguage ?? 'en'

  return (
    <div className="flex items-center gap-2">
      <Globe size={16} className="text-slate-400" />
      <label htmlFor="app-language-select" className="sr-only">
        {t('common.language')}
      </label>
      <select
        id="app-language-select"
        value={currentLang}
        onChange={(e) => i18n.changeLanguage(e.target.value)}
        className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-sm text-slate-700 outline-none focus:border-primary"
      >
        {SUPPORTED_LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {lang.label}
          </option>
        ))}
      </select>
    </div>
  )
}