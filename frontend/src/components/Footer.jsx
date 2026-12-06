import { ShieldLogo } from './ShieldLogo'
import { useLanguage } from '../i18n/LanguageContext'

export function Footer({ onNavigate }) {
  const { t } = useLanguage()
  const links = [
    { id: 'home', label: t.nav.home },
    { id: 'analyze', label: t.nav.analyze },
    { id: 'report', label: t.nav.report },
    { id: 'learn', label: t.nav.learn },
    { id: 'history', label: t.nav.history },
    { id: 'about', label: t.nav.about },
  ]

  return (
    <footer className="border-t hairline bg-[#07080d]">
      <div className="mx-auto flex max-w-[1280px] flex-col sm:flex-row items-start sm:items-center justify-between gap-6 px-4 sm:px-6 lg:px-8 py-8">
        <ShieldLogo showTagline size="sm" />

        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-4">
          {links.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => onNavigate(link.id)}
              className="text-[13px] text-[#a3a9b8] hover:text-[#eef0f5] cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8] rounded-[4px]"
            >
              {link.label}
            </button>
          ))}
        </nav>

        <p className="text-[12px] font-mono text-[#7a8296]">
          {t.footer.creditPrefix}{' '}
          <a
            href="https://github.com/heydamir/unslop"
            target="_blank"
            rel="noreferrer"
            className="text-[#a3a9b8] hover:text-[#eef0f5] underline underline-offset-4"
          >
            unslop
          </a>{' '}
          {t.footer.creditSuffix}
        </p>
      </div>
    </footer>
  )
}
