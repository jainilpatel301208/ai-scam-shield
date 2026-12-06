import { ShieldCheck, Server, Lock } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { useLanguage } from '../i18n/LanguageContext'

const ABOUT_ICONS = [ShieldCheck, Server, Lock]

export function AboutPage() {
  const { t } = useLanguage()

  return (
    <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-10 sm:py-14 animate-enter">
      <div className="pb-8 border-b hairline">
        <h1 className="text-[28px] sm:text-[36px] leading-[1.15] tracking-[-0.02em] font-medium text-[#eef0f5]">
          {t.about.title}
        </h1>
        <p className="mt-2 max-w-[42rem] text-[15px] leading-6 text-[#a3a9b8]">
          {t.about.subtitle}
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
        {t.about.cards.map((item, idx) => {
          const Icon = ABOUT_ICONS[idx % ABOUT_ICONS.length]
          return (
            <Card key={item.title} variant="default" className="p-6">
              <div className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-[#1a1e28] border hairline">
                <Icon size={16} strokeWidth={1.5} className="text-[#34d399]" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-[16px] font-medium text-[#eef0f5]">{item.title}</h2>
              <p className="mt-2 text-[14px] leading-6 text-[#a3a9b8]">{item.detail}</p>
            </Card>
          )
        })}
      </div>
    </section>
  )
}
