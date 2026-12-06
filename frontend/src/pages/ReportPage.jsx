import { useEffect, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Globe,
  Lock,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { useLanguage } from '../i18n/LanguageContext'
import { fetchCommunityReports, submitScamReport } from '../services/api'

const REPORTABLE_TYPES = [
  'phishing',
  'KYC fraud',
  'fraudulent website',
  'fake offer',
  'social engineering',
  'job scam',
  'lottery',
]

function previewNormalizedDomain(rawValue) {
  const cleaned = rawValue.trim()
  if (!cleaned) return ''
  try {
    const withScheme = cleaned.includes('://') ? cleaned : `https://${cleaned}`
    const parsed = new URL(withScheme)
    return parsed.hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return ''
  }
}

export function ReportPage({ prefill = null, onScanUrl }) {
  const { t } = useLanguage()
  const [scamType, setScamType] = useState(prefill?.scamType || 'KYC fraud')
  const [domainInput, setDomainInput] = useState(prefill?.domain || '')
  const [feed, setFeed] = useState({
    total_reports: 0,
    blocked_domains: 0,
    blocklist: [],
    recent_reports: [],
  })
  const [loadingFeed, setLoadingFeed] = useState(true)
  const [feedError, setFeedError] = useState(null)

  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState(null)
  const [submittedRecord, setSubmittedRecord] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    if (prefill?.domain) setDomainInput(prefill.domain)
    if (prefill?.scamType && REPORTABLE_TYPES.includes(prefill.scamType)) {
      setScamType(prefill.scamType)
    }
  }, [prefill])

  const loadFeed = async () => {
    setLoadingFeed(true)
    setFeedError(null)
    try {
      const data = await fetchCommunityReports(25)
      if (data) setFeed(data)
    } catch (err) {
      setFeedError(err?.message || 'Unable to load community blocklist.')
    } finally {
      setLoadingFeed(false)
    }
  }

  useEffect(() => {
    loadFeed()
  }, [])

  const todayIso = new Date().toISOString().slice(0, 10)
  const previewDomain = previewNormalizedDomain(domainInput)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitError(null)
    setSubmittedRecord(null)
    setSubmitting(true)
    try {
      const res = await submitScamReport({
        scamType,
        domain: domainInput,
      })
      setSubmittedRecord(res.report)
      setDomainInput('')
      await loadFeed()
    } catch (err) {
      setSubmitError(err?.message || 'Unable to submit anonymized report.')
    } finally {
      setSubmitting(false)
    }
  }

  const filteredBlocklist = (feed.blocklist || []).filter((entry) => {
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase()
    return (
      entry.domain.toLowerCase().includes(q) ||
      entry.scam_types.some((item) => item.toLowerCase().includes(q))
    )
  })

  return (
    <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-10 sm:py-14 animate-enter space-y-10">
      {/* Page header */}
      <div className="pb-8 border-b hairline flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <h1 className="text-[28px] sm:text-[36px] leading-[1.15] tracking-[-0.02em] font-medium text-[#eef0f5]">
            {t.report.title}
          </h1>
          <p className="mt-2 max-w-[44rem] text-[15px] leading-6 text-[#a3a9b8]">
            {t.report.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="blue">{t.report.autoCheckedLabel}</Badge>
          <Badge tone="green">
            <span className="font-mono tabular-nums">{feed.blocked_domains}</span>{' '}
            {t.report.blockedDomainsLabel}
          </Badge>
        </div>
      </div>

      {/* Main layout: Left form + Right blocklist stats & feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Anonymized Report Form */}
        <Card variant="default" className="lg:col-span-5 p-6 space-y-6">
          <div className="flex items-start gap-3 rounded-[10px] bg-[#07080d] border border-[#34d399]/25 p-4">
            <Lock size={17} strokeWidth={1.5} className="mt-0.5 shrink-0 text-[#34d399]" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-[13px] font-medium text-[#eef0f5]">{t.report.privacyTitle}</p>
              <p className="text-[12px] leading-5 text-[#a3a9b8]">{t.report.privacyBody}</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b hairline">
              <ShieldAlert size={17} strokeWidth={1.5} className="text-[#f59e0b]" aria-hidden="true" />
              <h2 className="text-[17px] font-medium text-[#eef0f5]">{t.report.formTitle}</h2>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="report-scam-type" className="block text-[13px] font-medium text-[#a3a9b8]">
                {t.report.scamTypeLabel}
              </label>
              <select
                id="report-scam-type"
                value={scamType}
                onChange={(e) => setScamType(e.target.value)}
                className="w-full h-11 rounded-[8px] bg-[#07080d] border hairline px-3.5 text-[14px] text-[#eef0f5] focus:outline-none focus:border-[#38bdf8]"
              >
                {REPORTABLE_TYPES.map((typeKey) => (
                  <option key={typeKey} value={typeKey}>
                    {t.scamTypes[typeKey] || typeKey}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="report-domain" className="block text-[13px] font-medium text-[#a3a9b8]">
                {t.report.domainLabel}
              </label>
              <input
                id="report-domain"
                type="text"
                required
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                placeholder={t.report.domainPlaceholder}
                className="w-full h-11 rounded-[8px] bg-[#07080d] border hairline px-3.5 font-mono text-[13px] text-[#eef0f5] placeholder:text-[#7a8296] focus:outline-none focus:border-[#38bdf8]"
              />
            </div>

            {/* Live anonymized record preview */}
            <div className="rounded-[10px] bg-[#07080d] border hairline p-3.5 space-y-1.5 text-[12px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#7a8296]">{t.report.previewDomain}</span>
                <span className="font-mono text-[#eef0f5] truncate max-w-[230px]">
                  {previewDomain || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#7a8296]">{t.report.previewDate}</span>
                <span className="font-mono text-[#a3a9b8] tabular-nums">{todayIso}</span>
              </div>
            </div>

            {submitError && (
              <div className="rounded-[10px] bg-[#e5484d]/10 border border-[#e5484d]/30 p-3.5 flex items-start gap-2.5 text-[13px] text-[#fca5a5]">
                <AlertCircle size={16} strokeWidth={1.5} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>{submitError}</span>
              </div>
            )}

            {submittedRecord && (
              <div className="rounded-[10px] bg-[#34d399]/10 border border-[#34d399]/30 p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 size={17} strokeWidth={1.5} className="mt-0.5 shrink-0 text-[#34d399]" aria-hidden="true" />
                  <div className="space-y-1">
                    <p className="text-[13px] font-medium text-[#eef0f5]">{t.report.successTitle}</p>
                    <p className="text-[12px] text-[#a3a9b8]">
                      {t.report.successBodyPrefix}{' '}
                      <span className="font-mono text-[#eef0f5]">{submittedRecord.domain}</span>.
                    </p>
                  </div>
                </div>
                {onScanUrl && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => onScanUrl(`https://${submittedRecord.domain}`)}
                  >
                    <Globe size={14} strokeWidth={1.5} className="text-[#38bdf8]" aria-hidden="true" />
                    <span>{t.report.testDomainBtn}</span>
                  </Button>
                )}
              </div>
            )}

            <Button type="submit" size="md" variant="primary" className="w-full" disabled={submitting}>
              <Send size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>{submitting ? t.report.submittingBtn : t.report.submitBtn}</span>
            </Button>
          </form>
        </Card>

        {/* Right: Community Blocklist & Recent Reports */}
        <div className="lg:col-span-7 space-y-6">
          {/* Summary tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card variant="default" className="p-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-[12px] text-[#7a8296]">{t.report.blockedDomainsLabel}</p>
                <p className="mt-1 font-mono text-[26px] font-medium tabular-nums text-[#eef0f5]">
                  {feed.blocked_domains}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#1a1e28] border hairline">
                <ShieldCheck size={18} strokeWidth={1.5} className="text-[#38bdf8]" aria-hidden="true" />
              </div>
            </Card>

            <Card variant="default" className="p-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-[12px] text-[#7a8296]">{t.report.totalReportsLabel}</p>
                <p className="mt-1 font-mono text-[26px] font-medium tabular-nums text-[#eef0f5]">
                  {feed.total_reports}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#1a1e28] border hairline">
                <Database size={18} strokeWidth={1.5} className="text-[#34d399]" aria-hidden="true" />
              </div>
            </Card>
          </div>

          {/* Community blocklist table */}
          <Card variant="default" className="p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b hairline">
              <div className="flex items-center gap-2.5">
                <Globe size={17} strokeWidth={1.5} className="text-[#38bdf8]" aria-hidden="true" />
                <h2 className="text-[17px] font-medium text-[#eef0f5]">{t.report.blocklistTitle}</h2>
                <Badge tone="neutral">{filteredBlocklist.length}</Badge>
              </div>

              <div className="relative w-full sm:w-64">
                <Search
                  size={14}
                  strokeWidth={1.5}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7a8296]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.report.searchPlaceholder}
                  className="w-full h-9 rounded-[8px] bg-[#07080d] border hairline pl-8 pr-3 text-[13px] text-[#eef0f5] placeholder:text-[#7a8296] focus:outline-none focus:border-[#38bdf8]"
                />
              </div>
            </div>

            {feedError ? (
              <p className="text-[13px] text-[#fca5a5]">{feedError}</p>
            ) : loadingFeed ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((idx) => (
                  <div key={idx} className="h-11 rounded-[8px] bg-[#1a1e28]/60 animate-pulse" />
                ))}
              </div>
            ) : filteredBlocklist.length === 0 ? (
              <p className="text-[13px] text-[#7a8296]">{t.report.emptyBlocklist}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b hairline text-[11px] font-mono uppercase tracking-[0.04em] text-[#7a8296]">
                      <th className="py-2.5 pr-4 font-medium">{t.report.colDomain}</th>
                      <th className="py-2.5 px-3 font-medium">{t.report.colType}</th>
                      <th className="py-2.5 px-3 font-medium">{t.report.colReports}</th>
                      <th className="py-2.5 px-3 font-medium">{t.report.colDate}</th>
                      {onScanUrl && <th className="py-2.5 pl-3 text-right font-medium">{t.report.colAction}</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(238,240,245,0.06)] text-[13px]">
                    {filteredBlocklist.map((entry) => (
                      <tr key={entry.domain} className="hover:bg-[#1a1e28]/35 transition-colors">
                        <td className="py-3 pr-4 font-mono text-[#eef0f5]">{entry.domain}</td>
                        <td className="py-3 px-3">
                          <div className="flex flex-wrap gap-1">
                            {entry.scam_types.map((typeKey) => (
                              <Badge key={typeKey} tone="warn">
                                {t.scamTypes[typeKey] || typeKey}
                              </Badge>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-[#eef0f5]">
                          {entry.report_count}
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-[#7a8296]">
                          {entry.last_reported_date}
                        </td>
                        {onScanUrl && (
                          <td className="py-3 pl-3 text-right">
                            <button
                              type="button"
                              onClick={() => onScanUrl(`https://${entry.domain}`)}
                              className="inline-flex h-8 items-center rounded-[6px] border hairline bg-[#07080d] px-2.5 text-[12px] font-medium text-[#38bdf8] hover:bg-[#1a1e28] cursor-pointer"
                            >
                              {t.report.scanLink}
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Recent anonymized log */}
          {feed.recent_reports?.length > 0 && (
            <Card variant="default" className="p-5 space-y-3">
              <h3 className="text-[14px] font-medium text-[#eef0f5]">{t.report.recentTitle}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {feed.recent_reports.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className="rounded-[8px] bg-[#07080d] border hairline px-3.5 py-2.5 flex items-center justify-between gap-3 text-[12px]"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-[#eef0f5] truncate">{item.domain}</p>
                      <p className="text-[#7a8296] truncate">
                        {t.scamTypes[item.scam_type] || item.scam_type}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono tabular-nums text-[#7a8296]">
                      {item.reported_date}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </section>
  )
}
