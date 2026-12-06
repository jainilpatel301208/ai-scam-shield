import { AlertTriangle, BookOpen, CheckCircle2 } from 'lucide-react'
import { Card } from './ui/Card'
import { Badge } from './ui/Badge'
import { useLanguage } from '../i18n/LanguageContext'

export function ScamKnowledgeSection({ scams = [] }) {
  const { lang } = useLanguage()

  if (!scams || scams.length === 0) return null

  const heading =
    lang === 'hi'
      ? 'मिलते-जुलते भारतीय घोटाला पैटर्न'
      : 'Matched India Scam Patterns'
  const subtitle =
    lang === 'hi'
      ? 'हमारे सुरक्षा ज्ञानकोश से इस मामले से जुड़े संभावित घोटाले'
      : 'Relevant India-specific scam playbooks matched to this inspection'
  const howLabel = lang === 'hi' ? 'यह घोटाला कैसे काम करता है' : 'How it works'
  const signsLabel = lang === 'hi' ? 'मुख्य चेतावनी संकेत' : 'Warning signs'
  const doLabel = lang === 'hi' ? 'क्या करें' : 'What to do'

  return (
    <Card variant="default" className="p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b hairline">
        <div className="flex items-center gap-2.5">
          <BookOpen size={18} strokeWidth={1.5} className="text-[#38bdf8]" aria-hidden="true" />
          <div>
            <h2 className="text-[18px] font-medium text-[#eef0f5]">{heading}</h2>
            <p className="text-[13px] text-[#7a8296]">{subtitle}</p>
          </div>
        </div>
        <Badge tone="blue">
          {scams.length} {lang === 'hi' ? 'मिलान' : scams.length === 1 ? 'match' : 'matches'}
        </Badge>
      </div>

      <div className={`grid grid-cols-1 ${scams.length > 1 ? 'lg:grid-cols-2' : ''} gap-4`}>
        {scams.map((scam) => (
          <div
            key={scam.id}
            className="rounded-[12px] bg-[#07080d] border hairline p-5 space-y-4"
          >
            <div className="space-y-1.5">
              <h3 className="text-[16px] font-medium text-[#eef0f5]">{scam.name}</h3>
              <p className="text-[12px] font-mono text-[#38bdf8]">{howLabel}</p>
              <p className="text-[13px] leading-5 text-[#a3a9b8]">{scam.how_it_works}</p>
            </div>

            <div className="space-y-2 pt-3 border-t hairline">
              <p className="flex items-center gap-1.5 text-[12px] font-medium text-[#eef0f5]">
                <AlertTriangle size={14} strokeWidth={1.5} className="text-[#f59e0b]" aria-hidden="true" />
                <span>{signsLabel}</span>
              </p>
              <ul className="space-y-1.5">
                {scam.warning_signs.map((sign) => (
                  <li key={sign} className="flex items-start gap-2 text-[12px] leading-5 text-[#a3a9b8]">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#f59e0b]" aria-hidden="true" />
                    <span>{sign}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2 pt-3 border-t hairline">
              <p className="flex items-center gap-1.5 text-[12px] font-medium text-[#eef0f5]">
                <CheckCircle2 size={14} strokeWidth={1.5} className="text-[#34d399]" aria-hidden="true" />
                <span>{doLabel}</span>
              </p>
              <ul className="space-y-1.5">
                {scam.what_to_do.map((step) => (
                  <li key={step} className="flex items-start gap-2 text-[12px] leading-5 text-[#a3a9b8]">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#34d399]" aria-hidden="true" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>
    </Card>
  )
}
