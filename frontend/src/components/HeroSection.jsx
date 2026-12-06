import { ArrowRight, BookOpen } from 'lucide-react'
import { Button } from './ui/Button'
import { GlyphShieldCanvas } from './GlyphShieldCanvas'
import { useLanguage } from '../i18n/LanguageContext'

export function HeroSection({ onStartAnalyze, onOpenLearn }) {
  const { t } = useLanguage()

  return (
    <section className="relative overflow-hidden border-b hairline bg-[#07080d]">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-20 sm:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center">
          {/* Left: headline on calm open dark sky */}
          <div className="lg:col-span-6 animate-enter z-10">
            <h1 className="text-[40px] sm:text-[54px] lg:text-[64px] leading-[1.03] tracking-[-0.03em] font-medium text-[#eef0f5]">
              {t.hero.headline}
            </h1>

            <p className="mt-5 max-w-[32rem] text-[17px] sm:text-[18px] leading-[28px] text-[#a3a9b8]">
              {t.hero.subhead}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button size="lg" variant="primary" onClick={onStartAnalyze}>
                <span>{t.hero.ctaPrimary}</span>
                <ArrowRight size={17} strokeWidth={1.5} aria-hidden="true" />
              </Button>
              <Button size="lg" variant="secondary" onClick={onOpenLearn}>
                <BookOpen size={17} strokeWidth={1.5} aria-hidden="true" />
                <span>{t.hero.ctaSecondary}</span>
              </Button>
            </div>
          </div>

          {/* Right: Glyph artwork with pinned forensic callouts */}
          <div
            className="lg:col-span-6 animate-enter"
            style={{ animationDelay: '70ms' }}
          >
            <GlyphShieldCanvas />
          </div>
        </div>
      </div>
    </section>
  )
}
