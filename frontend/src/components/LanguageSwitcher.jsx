import { Languages } from 'lucide-react'
import { useLanguage } from '../i18n/LanguageContext'

export function LanguageSwitcher({ className = '' }) {
  const { lang, setLang, t } = useLanguage()

  return (
    <div
      role="group"
      aria-label="Language switcher"
      className={`inline-flex items-center rounded-[8px] bg-[#07080d] border hairline p-0.5 ${className}`}
    >
      <span className="px-2 text-[#7a8296] hidden sm:inline-flex" aria-hidden="true">
        <Languages size={14} strokeWidth={1.5} />
      </span>
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        aria-label={t.nav.switchToEnglish}
        className={`h-8 px-2.5 rounded-[6px] text-[12px] font-mono font-medium cursor-pointer transition-colors duration-150 ${
          lang === 'en'
            ? 'bg-[#1a1e28] text-[#eef0f5] border hairline-strong'
            : 'text-[#a3a9b8] border border-transparent hover:text-[#eef0f5]'
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang('hi')}
        aria-pressed={lang === 'hi'}
        aria-label={t.nav.switchToHindi}
        className={`h-8 px-2.5 rounded-[6px] text-[12px] font-medium cursor-pointer transition-colors duration-150 ${
          lang === 'hi'
            ? 'bg-[#1a1e28] text-[#eef0f5] border hairline-strong'
            : 'text-[#a3a9b8] border border-transparent hover:text-[#eef0f5]'
        }`}
      >
        हिंदी
      </button>
    </div>
  )
}
