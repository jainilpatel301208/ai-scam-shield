import { AlertTriangle, ArrowRight, ShieldAlert } from 'lucide-react'
import { Card } from './ui/Card'
import { Badge } from './ui/Badge'
import { Button } from './ui/Button'
import { SCAM_OF_THE_WEEK } from '../data/quizData'
import { useLanguage } from '../i18n/LanguageContext'

export function ScamOfTheWeekCard({ onTestMessage }) {
  const { lang } = useLanguage()
  const content = SCAM_OF_THE_WEEK[lang] || SCAM_OF_THE_WEEK.en

  return (
    <Card variant="default" className="p-6 sm:p-7 border-[#38bdf8]/20">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge tone="warn">
              <ShieldAlert size={13} strokeWidth={1.5} aria-hidden="true" />
              <span>{content.badge}</span>
            </Badge>
          </div>

          <h2 className="text-[22px] sm:text-[26px] leading-[1.2] tracking-[-0.015em] font-medium text-[#eef0f5]">
            {content.title}
          </h2>

          <p className="text-[14px] leading-6 text-[#a3a9b8]">{content.summary}</p>

          <div className="rounded-[10px] bg-[#07080d] border hairline p-4">
            <p className="font-mono text-[13px] leading-6 text-[#fca5a5]">
              {content.sampleQuote}
            </p>
          </div>

          {onTestMessage && (
            <div className="pt-1">
              <Button size="sm" variant="primary" onClick={onTestMessage}>
                <span>{content.cta}</span>
                <ArrowRight size={15} strokeWidth={1.5} aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-[12px] bg-[#07080d] border hairline p-5 space-y-3">
          <div className="flex items-center gap-2 text-[13px] font-medium text-[#eef0f5]">
            <AlertTriangle size={16} strokeWidth={1.5} className="text-[#f59e0b]" aria-hidden="true" />
            <span>{lang === 'hi' ? 'कैसे पहचानें' : 'Key warning signs'}</span>
          </div>

          <ul className="space-y-2.5">
            {content.signs.map((sign) => (
              <li key={sign} className="flex items-start gap-2.5 text-[13px] leading-5 text-[#a3a9b8]">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#f59e0b]" aria-hidden="true" />
                <span>{sign}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Card>
  )
}
