import { ArrowRight, Clock, FileDown, Lock, ShieldCheck, Trash2, X } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { useLanguage } from '../i18n/LanguageContext'
import { downloadReportAsPdf } from '../utils/pdfReport'

function getToneForRiskLevel(level) {
  if (level === 'Safe') return 'green'
  if (level === 'Suspicious') return 'warn'
  return 'danger'
}

export function HistoryPage({
  history = [],
  autoDeleteAfterAnalysis = false,
  onToggleAutoDelete,
  onOpenAnalyze,
  onOpenResult,
  onDeleteItem,
  onClearHistory,
}) {
  const { lang, t } = useLanguage()

  return (
    <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-10 sm:py-14 animate-enter space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b hairline">
        <div>
          <h1 className="text-[28px] sm:text-[36px] leading-[1.15] tracking-[-0.02em] font-medium text-[#eef0f5]">
            {t.history.title}
          </h1>
          <p className="mt-2 text-[15px] leading-6 text-[#a3a9b8]">{t.history.subtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          {history.length > 0 && (
            <Button size="sm" variant="ghost" onClick={onClearHistory}>
              <Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>{t.history.clearHistory}</span>
            </Button>
          )}
          <Button size="sm" variant="primary" onClick={() => onOpenAnalyze('message')}>
            <span>{t.history.newInspection}</span>
            <ArrowRight size={15} strokeWidth={1.5} aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Privacy notice & Auto-delete after analysis toggle */}
      <Card variant="default" className="p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-3.5 max-w-[46rem]">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#34d399]/10 border border-[#34d399]/25">
              <Lock size={16} strokeWidth={1.5} className="text-[#34d399]" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[15px] font-medium text-[#eef0f5]">
                  {t.history.privacyTitle}
                </h2>
                <Badge tone="green">
                  <ShieldCheck size={12} strokeWidth={1.5} aria-hidden="true" />
                  <span>{t.history.maskedBadge}</span>
                </Badge>
              </div>
              <p className="text-[13px] leading-5 text-[#a3a9b8]">{t.history.privacyBody}</p>
            </div>
          </div>

          <div className="flex items-center justify-between lg:justify-end gap-4 rounded-[10px] bg-[#07080d] border hairline px-4 py-3 shrink-0">
            <div className="space-y-0.5">
              <span className="block text-[13px] font-medium text-[#eef0f5]">
                {t.history.autoDeleteLabel}
              </span>
              <span className="block text-[12px] text-[#7a8296] max-w-[230px]">
                {t.history.autoDeleteHint}
              </span>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={autoDeleteAfterAnalysis}
              aria-label={t.history.autoDeleteLabel}
              onClick={() => onToggleAutoDelete(!autoDeleteAfterAnalysis)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8] ${
                autoDeleteAfterAnalysis
                  ? 'bg-[#34d399] border-[#34d399]'
                  : 'bg-[#1a1e28] hairline-strong'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-[#07080d] transition-transform duration-150 ${
                  autoDeleteAfterAnalysis
                    ? 'translate-x-6'
                    : 'translate-x-1 bg-[#a3a9b8]'
                }`}
              />
            </button>
          </div>
        </div>
      </Card>

      {history.length === 0 ? (
        <Card variant="default" className="p-8 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-[10px] bg-[#1a1e28] border hairline">
            <Clock size={18} strokeWidth={1.5} className="text-[#7a8296]" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-[18px] font-medium text-[#eef0f5]">{t.history.emptyTitle}</h2>
          <p className="mt-1.5 text-[14px] text-[#a3a9b8]">{t.history.emptyBody}</p>
          <div className="mt-5">
            <Button size="md" variant="primary" onClick={() => onOpenAnalyze('message')}>
              <span>{t.history.analyzeAction}</span>
            </Button>
          </div>
        </Card>
      ) : (
        <Card variant="default" className="overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-b hairline bg-[#07080d]">
            <div className="flex items-center gap-2 text-[13px] font-medium text-[#eef0f5]">
              <Clock size={16} strokeWidth={1.5} className="text-[#7a8296]" aria-hidden="true" />
              <span>{t.history.savedTitle}</span>
            </div>
            <span className="text-[12px] font-mono text-[#7a8296] tabular-nums">
              {history.length}{' '}
              {history.length === 1 ? t.history.scanSingular : t.history.scanPlural}
            </span>
          </div>

          <div className="divide-y divide-[#eef0f5]/8">
            {history.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-5 py-4 hover:bg-[#1a1e28]/40 transition-colors duration-150"
              >
                <button
                  type="button"
                  onClick={() => onOpenResult(entry)}
                  className="flex-1 text-left space-y-1 min-w-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#38bdf8] rounded-[6px]"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[12px] text-[#7a8296] tabular-nums">
                      {entry.id}
                    </span>
                    <Badge tone="neutral">
                      {t.analyze.tabs[entry.channelKey] || entry.channel}
                    </Badge>
                    <Badge tone="blue">{t.scamTypes[entry.scamType] || entry.scamType}</Badge>
                    <span className="text-[12px] font-mono text-[#7a8296]">{entry.timestamp}</span>
                  </div>
                  <p className="text-[14px] text-[#eef0f5] truncate">{entry.preview}</p>
                </button>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <span className="font-mono text-[13px] tabular-nums text-[#eef0f5]">
                    {entry.score}/100
                  </span>
                  <Badge tone={getToneForRiskLevel(entry.riskLevel)}>
                    {t.results.riskLevels[entry.riskLevel] || entry.riskLevel}
                  </Badge>

                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => downloadReportAsPdf(entry.result, { lang, scanId: entry.id })}
                  >
                    <FileDown size={14} strokeWidth={1.5} className="text-[#38bdf8]" aria-hidden="true" />
                    <span>{t.history.downloadPdf}</span>
                  </Button>

                  {onDeleteItem && (
                    <button
                      type="button"
                      onClick={() => onDeleteItem(entry.id)}
                      aria-label={t.history.deleteEntry}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-[#7a8296] hover:text-[#f87171] hover:bg-[#1a1e28] cursor-pointer transition-colors duration-150"
                    >
                      <X size={15} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </section>
  )
}
