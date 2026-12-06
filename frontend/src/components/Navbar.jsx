import { useState } from 'react'
import { Menu, X, ArrowUpRight } from 'lucide-react'
import { ShieldLogo } from './ShieldLogo'
import { Button } from './ui/Button'
import { LanguageSwitcher } from './LanguageSwitcher'
import { useLanguage } from '../i18n/LanguageContext'

export function Navbar({ activePage, onNavigate }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { t } = useLanguage()

  const navItems = [
    { id: 'home', label: t.nav.home },
    { id: 'analyze', label: t.nav.analyze },
    { id: 'report', label: t.nav.report },
    { id: 'learn', label: t.nav.learn },
    { id: 'history', label: t.nav.history },
    { id: 'about', label: t.nav.about },
  ]

  const handleSelect = (id) => {
    onNavigate(id)
    setMobileOpen(false)
  }

  return (
    <header className="sticky top-0 z-40 border-b hairline bg-[#0b0d14]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="rounded-[8px] text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8]"
          aria-label="AI Scam Shield home"
        >
          <ShieldLogo showTagline={false} size="sm" />
        </button>

        {/* Desktop navigation */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
          {navItems.map((item) => {
            const isActive = activePage === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`h-9 px-3.5 rounded-[8px] text-[14px] font-medium cursor-pointer transition-[background-color,color,border-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8] ${
                  isActive
                    ? 'bg-[#1a1e28] text-[#eef0f5] border hairline-strong shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'text-[#a3a9b8] border border-transparent hover:text-[#eef0f5] hover:bg-[#11141c]'
                }`}
              >
                {item.label}
              </button>
            )
          })}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          <LanguageSwitcher />
          <Button size="sm" variant="primary" onClick={() => handleSelect('analyze')}>
            <span>{t.nav.scanContent}</span>
            <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
          </Button>
        </div>

        {/* Mobile controls */}
        <div className="md:hidden flex items-center gap-2">
          <LanguageSwitcher />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? t.nav.closeMenu : t.nav.openMenu}
            className="inline-flex h-11 w-11 items-center justify-center rounded-[8px] border hairline bg-[#11141c] text-[#eef0f5] cursor-pointer transition-colors duration-150 hover:bg-[#1a1e28] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8]"
          >
            {mobileOpen ? (
              <X size={18} strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Menu size={18} strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t hairline bg-[#07080d] px-4 py-4">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {navItems.map((item) => {
              const isActive = activePage === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex h-11 items-center justify-between rounded-[8px] px-3.5 text-[14px] font-medium text-left cursor-pointer transition-colors duration-150 ${
                    isActive
                      ? 'bg-[#1a1e28] text-[#eef0f5] border hairline-strong'
                      : 'text-[#a3a9b8] border border-transparent hover:bg-[#11141c] hover:text-[#eef0f5]'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-[#34d399]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              )
            })}
            <div className="pt-3 mt-2 border-t hairline">
              <Button
                className="w-full"
                size="md"
                variant="primary"
                onClick={() => handleSelect('analyze')}
              >
                <span>{t.nav.scanContent}</span>
                <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
              </Button>
            </div>
          </nav>
        </div>
      )}
    </header>
  )
}
