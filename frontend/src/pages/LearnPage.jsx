import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Search } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { ScamOfTheWeekCard } from '../components/ScamOfTheWeekCard'
import { IllustratedTipsGrid } from '../components/IllustratedTipsGrid'
import { ScamQuiz } from '../components/ScamQuiz'
import { useLanguage } from '../i18n/LanguageContext'
import { fetchKnowledgeBase } from '../services/api'

export function LearnPage({ onOpenAnalyze }) {
  const { lang, t } = useLanguage()
  const [kbEntries, setKbEntries] = useState([])
  const [query, setQuery] = useState('')
  const [loadingKb, setLoadingKb] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoadingKb(true)
    fetchKnowledgeBase(lang)
      .then((data) => {
        if (!cancelled && Array.isArray(data)) {
          setKbEntries(data)
        }
      })
      .catch(() => {
        if (!cancelled) setKbEntries([])
      })
      .finally(() => {
        if (!cancelled) setLoadingKb(false)
      })
    return () => {
      cancelled = true
    }
  }, [lang])

  const filtered = kbEntries.filter((entry) => {
    if (!query.trim()) return true
    const q = query.toLowerCase()
    return (
      entry.name.toLowerCase().includes(q) ||
      entry.how_it_works.toLowerCase().includes(q) ||
      entry.warning_signs.some((s) => s.toLowerCase().includes(q))
    )
  })

  const kbHeading =
    lang === 'hi'
      ? 'भारत में प्रचलित 15 प्रमुख ऑनलाइन घोटाले'
      : '15 Common India-Specific Scams'
  const searchPlaceholder =
    lang === 'hi'
      ? 'घोटाला खोजें (जैसे KYC, UPI, बिजली)...'
      : 'Search scams (e.g. KYC, UPI, electricity)'
  const signsTitle = lang === 'hi' ? 'चेतावनी संकेत' : 'Warning signs'
  const actionTitle = lang === 'hi' ? 'क्या करें' : 'What to do'

  return (
    <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-10 sm:py-14 animate-enter space-y-12">
      <div className="pb-8 border-b hairline flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[36px] leading-[1.15] tracking-[-0.02em] font-medium text-[#eef0f5]">
            {t.learn.title}
          </h1>
          <p className="mt-2 max-w-[42rem] text-[15px] leading-6 text-[#a3a9b8]">
            {t.learn.subtitle}
          </p>
        </div>

        <Badge tone="green">Empower Everyone</Badge>
      </div>

      {/* 1. Scam of the Week spotlight */}
      <ScamOfTheWeekCard onTestMessage={onOpenAnalyze ? () => onOpenAnalyze('message') : null} />

      {/* 2. Short illustrated safety tips */}
      <IllustratedTipsGrid />

      {/* 3. Interactive 10-question Scam or Safe quiz with badges */}
      <ScamQuiz />

      {/* 4. 15 India-specific scams directory from knowledge base */}
      {!loadingKb && kbEntries.length > 0 && (
        <div className="pt-8 border-t hairline space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <h2 className="text-[22px] font-medium text-[#eef0f5]">{kbHeading}</h2>
              <Badge tone="green">{filtered.length}</Badge>
            </div>

            <div className="relative w-full sm:w-80">
              <Search
                size={15}
                strokeWidth={1.5}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7a8296]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full h-10 rounded-[8px] bg-[#07080d] border hairline pl-9 pr-3.5 text-[13px] text-[#eef0f5] placeholder:text-[#7a8296] focus:outline-none focus:border-[#38bdf8]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((entry) => (
              <Card key={entry.id} variant="default" className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <h3 className="text-[15px] font-medium text-[#eef0f5]">{entry.name}</h3>
                  <p className="text-[13px] leading-5 text-[#a3a9b8]">{entry.how_it_works}</p>
                </div>

                <div className="space-y-3 pt-3 border-t hairline">
                  <div className="space-y-1">
                    <p className="flex items-center gap-1.5 text-[12px] font-medium text-[#eef0f5]">
                      <AlertTriangle size={13} strokeWidth={1.5} className="text-[#f59e0b]" aria-hidden="true" />
                      <span>{signsTitle}</span>
                    </p>
                    <ul className="space-y-1">
                      {entry.warning_signs.slice(0, 2).map((sign) => (
                        <li key={sign} className="text-[12px] leading-4 text-[#7a8296]">
                          • {sign}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-1">
                    <p className="flex items-center gap-1.5 text-[12px] font-medium text-[#eef0f5]">
                      <CheckCircle2 size={13} strokeWidth={1.5} className="text-[#34d399]" aria-hidden="true" />
                      <span>{actionTitle}</span>
                    </p>
                    <ul className="space-y-1">
                      {entry.what_to_do.slice(0, 2).map((step) => (
                        <li key={step} className="text-[12px] leading-4 text-[#a3a9b8]">
                          • {step}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
