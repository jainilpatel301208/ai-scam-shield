import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react'
import { Card } from './ui/Card'
import { Badge } from './ui/Badge'
import { useLanguage } from '../i18n/LanguageContext'

const DEFAULT_SIGNALS = [
  {
    label: 'Lookalike domain',
    detail: 'usps-customs-fee[.]support is not an official usps.com domain',
  },
  {
    label: 'Artificial urgency',
    detail: '24-hour delivery cancellation deadline pressures quick payment',
  },
  {
    label: 'Micro-fee card harvest',
    detail: 'Requests $1.99 fee to capture full payment card details',
  },
]

const DEFAULT_ACTIONS = [
  'Do not open the link or enter card details',
  'Track any expected parcel directly on usps.com',
  'Forward the SMS to 7726 (SPAM) and delete the thread',
]

export function InspectionPreviewCard({
  sourceLabel = 'SMS message',
  riskScore = 88,
  verdict = 'High risk',
  excerpt = 'USPS: Parcel #9405 is held due to an unpaid $1.99 customs fee. Confirm address within 24h at usps-customs-fee.support',
  signals = DEFAULT_SIGNALS,
  actions = DEFAULT_ACTIONS,
}) {
  const { t } = useLanguage()

  return (
    <Card variant="default" className="p-5 sm:p-6">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b hairline">
        <div className="flex items-center gap-2.5">
          <ShieldAlert size={18} strokeWidth={1.5} className="text-[#f87171]" aria-hidden="true" />
          <span className="text-[14px] font-medium text-[#eef0f5]">
            {t.previewCard.forensicReadout}
          </span>
          <Badge tone="neutral">{sourceLabel}</Badge>
        </div>

        <div className="flex items-center gap-2">
          <Badge tone="danger">{verdict}</Badge>
          <span className="font-mono text-[13px] tabular-nums text-[#eef0f5]">
            {riskScore}
            <span className="text-[#7a8296]">/100</span>
          </span>
        </div>
      </div>

      {/* Inspected snippet */}
      <div className="mt-4 rounded-[10px] bg-[#07080d] border hairline p-3.5">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[12px] font-mono text-[#7a8296]">
            {t.previewCard.analyzedExcerpt}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[12px] font-mono text-[#38bdf8]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#38bdf8]" aria-hidden="true" />
            {t.previewCard.triggersMatched}
          </span>
        </div>
        <p className="font-mono text-[13px] leading-5 text-[#eef0f5]">“{excerpt}”</p>
      </div>

      {/* Explain: Why it looks risky */}
      <div className="mt-5">
        <div className="flex items-center gap-2 mb-3">
          <AlertTriangle size={16} strokeWidth={1.5} className="text-[#38bdf8]" aria-hidden="true" />
          <h3 className="text-[13px] font-medium text-[#eef0f5]">{t.previewCard.whyRisky}</h3>
        </div>

        <ul className="space-y-2">
          {signals.map((signal) => (
            <li
              key={signal.label}
              className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3 rounded-[8px] bg-[#1a1e28]/60 border hairline px-3 py-2.5"
            >
              <span className="shrink-0 font-mono text-[12px] text-[#38bdf8]">
                {signal.label}
              </span>
              <span className="text-[13px] leading-5 text-[#a3a9b8]">{signal.detail}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Prevent: Next steps */}
      <div className="mt-5 pt-4 border-t hairline">
        <div className="flex items-center gap-2 mb-2.5">
          <CheckCircle2 size={16} strokeWidth={1.5} className="text-[#34d399]" aria-hidden="true" />
          <h3 className="text-[13px] font-medium text-[#eef0f5]">
            {t.previewCard.recommendedActions}
          </h3>
        </div>
        <ul className="space-y-1.5">
          {actions.map((step) => (
            <li key={step} className="flex items-start gap-2.5 text-[13px] leading-5 text-[#a3a9b8]">
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#34d399]" aria-hidden="true" />
              <span>{step}</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  )
}
