import {
  AlertCircle,
  ArrowLeft,
  FileDown,
  Globe,
  Lock,
  Mail,
  MessageSquare,
  Mic,
  QrCode,
  RotateCcw,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { RiskMeter } from '../components/RiskMeter'
import { ResultsSkeleton } from '../components/ResultsSkeleton'
import { WhyRiskyPanel } from '../components/WhyRiskyPanel'
import { WhatToDoSection } from '../components/WhatToDoSection'
import { FamilyProtectionCard } from '../components/FamilyProtectionCard'
import { ScamKnowledgeSection } from '../components/ScamKnowledgeSection'
import { useLanguage } from '../i18n/LanguageContext'
import { downloadReportAsPdf } from '../utils/pdfReport'

const CHANNEL_ICONS = {
  message: MessageSquare,
  email: Mail,
  url: Globe,
  screenshot: ScanSearch,
  qr: QrCode,
  voice: Mic,
}

function getRiskTone(riskLevel) {
  if (riskLevel === 'Safe') return 'green'
  if (riskLevel === 'Suspicious') return 'warn'
  return 'danger'
}

export function ResultsPage({
  result,
  originalText = '',
  isLoading,
  error,
  channel = 'message',
  autoDeleteAfterAnalysis = false,
  onRetry,
  onBackToAnalyze,
  onNewScan,
  onReportDomain,
  onLoadSamplePreview,
}) {
  const { lang, t } = useLanguage()
  const ChannelIcon = CHANNEL_ICONS[channel] || MessageSquare
  const channelLabel = t.analyze.tabs[channel] || channel

  const getVerdictHeadline = (riskLevel, scamType) => {
    const localizedScam = t.scamTypes[scamType] || scamType
    if (riskLevel === 'Safe') return t.results.verdictSafe
    if (riskLevel === 'Suspicious') {
      return scamType && scamType !== 'safe'
        ? `${t.results.verdictSuspiciousPrefix} ${localizedScam} ${t.results.verdictSuspiciousSuffix}`
        : t.results.verdictSuspiciousGeneric
    }
    return scamType && scamType !== 'safe'
      ? `${t.results.verdictDangerousPrefix} ${localizedScam}`
      : t.results.verdictDangerousGeneric
  }

  return (
    <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      {/* 1. Loading State */}
      {isLoading && <ResultsSkeleton channelLabel={channelLabel} />}

      {/* 2. Error State */}
      {!isLoading && error && (
        <div className="mx-auto max-w-[680px] py-8 animate-enter">
          <Card variant="default" className="p-6 sm:p-8">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-[#e5484d]/10 border border-[#e5484d]/25">
                <AlertCircle size={20} strokeWidth={1.5} className="text-[#f87171]" aria-hidden="true" />
              </div>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="danger">{t.results.scanError}</Badge>
                  <Badge tone="neutral">{channelLabel}</Badge>
                </div>
                <h1 className="text-[22px] leading-[1.2] font-medium text-[#eef0f5]">
                  {t.results.errorHeading}
                </h1>
                <p className="text-[14px] leading-6 text-[#a3a9b8]">{error}</p>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t hairline flex flex-wrap items-center justify-between gap-3">
              <Button size="md" variant="secondary" onClick={onBackToAnalyze}>
                <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>{t.results.backToInput}</span>
              </Button>
              {onRetry && (
                <Button size="md" variant="primary" onClick={onRetry}>
                  <RotateCcw size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span>{t.results.retryScan}</span>
                </Button>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* 3. Empty State */}
      {!isLoading && !error && !result && (
        <div className="mx-auto max-w-[680px] py-8 animate-enter">
          <Card variant="default" className="p-6 sm:p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[10px] bg-[#1a1e28] border hairline">
              <ScanSearch size={20} strokeWidth={1.5} className="text-[#38bdf8]" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-[24px] font-medium text-[#eef0f5]">
              {t.results.emptyHeading}
            </h1>
            <p className="mt-2 mx-auto max-w-[30rem] text-[14px] leading-6 text-[#a3a9b8]">
              {t.results.emptyBody}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Button size="md" variant="primary" onClick={onNewScan}>
                <span>{t.results.goToAnalyze}</span>
              </Button>
              {onLoadSamplePreview && (
                <Button size="md" variant="secondary" onClick={onLoadSamplePreview}>
                  <span>{t.results.viewSampleResult}</span>
                </Button>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* 4. Completed Results State */}
      {!isLoading && !error && result && (
        <div className="space-y-6 animate-enter">
          {/* Header bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b hairline">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge tone="neutral">
                <ChannelIcon size={13} strokeWidth={1.5} aria-hidden="true" />
                <span>{t.analyze.tabs[result.channel] || result.channel}</span>
              </Badge>
              <Badge tone={result.used_fallback ? 'neutral' : 'blue'}>
                {result.used_fallback ? t.results.ruleFallbackMode : `AI: ${result.ai_provider}`}
              </Badge>
              {result.detected_language && (
                <Badge tone="neutral">
                  {t.results.detectedInput}:{' '}
                  {t.languages[result.detected_language] || result.detected_language}
                </Badge>
              )}
              {autoDeleteAfterAnalysis && (
                <Badge tone="green">{t.results.autoDeleteActiveBadge}</Badge>
              )}
              <span className="font-mono text-[12px] text-[#7a8296] tabular-nums">
                {t.results.confidence} {result.confidence}%
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => downloadReportAsPdf(result, { lang })}
              >
                <FileDown size={15} strokeWidth={1.5} className="text-[#38bdf8]" aria-hidden="true" />
                <span>{t.results.downloadPdf}</span>
              </Button>
              <Button size="sm" variant="secondary" onClick={onBackToAnalyze}>
                <ArrowLeft size={15} strokeWidth={1.5} aria-hidden="true" />
                <span>{t.results.editInput}</span>
              </Button>
              <Button size="sm" variant="primary" onClick={onNewScan}>
                <span>{t.results.newScan}</span>
              </Button>
            </div>
          </div>

          {/* Top row: Circular Risk Meter + Verdict Summary Card */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <Card variant="default" className="lg:col-span-4 p-6 flex flex-col items-center justify-center text-center">
              <RiskMeter score={result.final_risk_score} riskLevel={result.risk_level} />

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <Badge tone={getRiskTone(result.risk_level)}>
                  {t.results.riskLevels[result.risk_level] || result.risk_level}
                </Badge>
                <Badge tone={result.scam_type === 'safe' ? 'green' : 'blue'}>
                  {t.scamTypes[result.scam_type] || result.scam_type}
                </Badge>
              </div>

              <p className="mt-3 text-[12px] font-mono text-[#7a8296]">{t.results.riskScale}</p>
            </Card>

            <Card variant="default" className="lg:col-span-8 p-6 flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center gap-2 text-[13px] font-medium text-[#a3a9b8]">
                  {result.risk_level === 'Safe' ? (
                    <ShieldCheck size={16} strokeWidth={1.5} className="text-[#34d399]" aria-hidden="true" />
                  ) : (
                    <ShieldAlert
                      size={16}
                      strokeWidth={1.5}
                      className={result.risk_level === 'Suspicious' ? 'text-[#f59e0b]' : 'text-[#f87171]'}
                      aria-hidden="true"
                    />
                  )}
                  <span>{t.results.assessmentSummary}</span>
                </div>

                <h1 className="mt-2.5 text-[24px] sm:text-[28px] leading-[1.2] tracking-[-0.015em] font-medium text-[#eef0f5]">
                  {getVerdictHeadline(result.risk_level, result.scam_type)}
                </h1>

                <p className="mt-3 text-[15px] leading-6 text-[#a3a9b8]">
                  {result.explanation}
                </p>
              </div>

              {/* Score Breakdown Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-5 border-t hairline">
                <div className="rounded-[10px] bg-[#07080d] border hairline p-3.5">
                  <p className="text-[12px] text-[#7a8296]">{t.results.ruleEngineLabel}</p>
                  <p className="mt-1 font-mono text-[18px] font-medium tabular-nums text-[#eef0f5]">
                    {Math.round(result.rule_engine?.normalized_score ?? 0)}
                    <span className="text-[12px] text-[#7a8296]">/100</span>
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-[#7a8296] tabular-nums">
                    {t.results.rawLabel} {result.rule_engine?.raw_score ?? 0} · {t.results.weightLabel}{' '}
                    {Math.round((result.score_breakdown?.rule_weight ?? 0.55) * 100)}%
                  </p>
                </div>

                <div className="rounded-[10px] bg-[#07080d] border hairline p-3.5">
                  <p className="text-[12px] text-[#7a8296]">{t.results.aiSignalLabel}</p>
                  <p className="mt-1 font-mono text-[18px] font-medium tabular-nums text-[#eef0f5]">
                    {Math.round(result.score_breakdown?.effective_llm_risk ?? 0)}
                    <span className="text-[12px] text-[#7a8296]">/100</span>
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-[#7a8296] tabular-nums">
                    {t.results.confidence} {result.confidence}% · {t.results.weightLabel}{' '}
                    {Math.round((result.score_breakdown?.llm_weight ?? 0.45) * 100)}%
                  </p>
                </div>

                <div className="rounded-[10px] bg-[#07080d] border hairline p-3.5">
                  <p className="text-[12px] text-[#7a8296]">{t.results.fpGuardLabel}</p>
                  <p className="mt-1 font-mono text-[15px] font-medium text-[#eef0f5]">
                    {result.score_breakdown?.false_positive_adjustments?.length
                      ? t.results.discountApplied
                      : t.results.noAdjustment}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-[#34d399] truncate">
                    {result.score_breakdown?.false_positive_adjustments?.length
                      ? result.score_breakdown.false_positive_adjustments.join(', ')
                      : `${t.results.blendedLabel} ${Math.round(
                          result.score_breakdown?.blended_score ?? result.final_risk_score,
                        )}`}
                  </p>
                </div>
              </div>
            </Card>
          </div>

          {/* Second row: Why is this risky? Panel (+ Technical Metadata if present) */}
          {(() => {
            const hasDetails = Boolean(
              result.details?.url_checks ||
                result.details?.parsed_email ||
                result.details?.ocr_engine ||
                result.details?.qr_details ||
                result.details?.voice_details,
            )
            const displayOriginalText =
              result.details?.voice_details?.transcript ||
              result.details?.qr_details?.decoded_payload ||
              result.details?.ocr_text ||
              originalText
            return (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className={hasDetails ? 'lg:col-span-7' : 'lg:col-span-12'}>
                  <WhyRiskyPanel result={result} originalText={displayOriginalText} />
                </div>

                {hasDetails && (
                  <div className="lg:col-span-5 space-y-6">
                    {result.details?.voice_details && (
                      <Card variant="default" className="p-6 space-y-3">
                        <div className="flex items-center gap-2 pb-3 border-b hairline">
                          <Mic size={16} strokeWidth={1.5} className="text-[#38bdf8]" aria-hidden="true" />
                          <h2 className="text-[15px] font-medium text-[#eef0f5]">
                            {t.results.voiceTitle}
                          </h2>
                        </div>

                        <div className="space-y-2 text-[13px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#7a8296]">{t.results.transcriptionEngine}</span>
                            <span className="font-mono text-[#eef0f5]">
                              {result.details.voice_details.transcription_engine}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#7a8296]">{t.results.detectedInput}</span>
                            <span className="font-mono text-[#eef0f5]">
                              {t.languages[result.detected_language] || result.detected_language}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#7a8296]">{t.results.privacyCleanup}</span>
                            <span className="font-mono text-[#34d399]">{t.results.audioDeleted}</span>
                          </div>
                        </div>
                      </Card>
                    )}
                    {result.details?.qr_details && (
                      <Card variant="default" className="p-6 space-y-3">
                        <div className="flex items-center gap-2 pb-3 border-b hairline">
                          <QrCode size={16} strokeWidth={1.5} className="text-[#38bdf8]" aria-hidden="true" />
                          <h2 className="text-[15px] font-medium text-[#eef0f5]">
                            {t.results.qrCardTitle}
                          </h2>
                        </div>

                        <div className="space-y-2 text-[13px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#7a8296]">{t.results.payloadType}</span>
                            <Badge tone={result.details.qr_details.payload_type === 'upi_payment' ? 'warn' : 'blue'}>
                              {t.results.payloadTypes[result.details.qr_details.payload_type] ||
                                result.details.qr_details.payload_type}
                            </Badge>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#7a8296]">{t.results.captureSource}</span>
                            <span className="font-mono text-[#eef0f5]">
                              {result.details.qr_details.source === 'webcam'
                                ? t.results.webcam
                                : t.results.uploadedDeleted}
                            </span>
                          </div>

                          {result.details.qr_details.upi && (
                            <div className="pt-2 mt-2 border-t hairline space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[#7a8296]">{t.results.upiAction}</span>
                                <Badge tone={result.details.qr_details.upi.is_collect_request ? 'danger' : 'warn'}>
                                  {result.details.qr_details.upi.is_collect_request
                                    ? t.results.collectPull
                                    : `${t.results.outgoingPrefix} ${result.details.qr_details.upi.action || 'pay'}`}
                                </Badge>
                              </div>
                              {result.details.qr_details.upi.payee_vpa && (
                                <div className="flex items-center justify-between gap-3">
                                  <span className="text-[#7a8296]">{t.results.payeeVpa}</span>
                                  <span className="font-mono text-[#eef0f5] truncate max-w-[220px]">
                                    {result.details.qr_details.upi.payee_vpa}
                                  </span>
                                </div>
                              )}
                              {result.details.qr_details.upi.payee_name && (
                                <div className="flex items-center justify-between gap-3">
                                  <span className="text-[#7a8296]">{t.results.payeeName}</span>
                                  <span className="text-[#eef0f5] truncate max-w-[220px]">
                                    {result.details.qr_details.upi.payee_name}
                                  </span>
                                </div>
                              )}
                              {result.details.qr_details.upi.amount && (
                                <div className="flex items-center justify-between gap-3">
                                  <span className="text-[#7a8296]">{t.results.presetAmount}</span>
                                  <span className="font-mono text-[#f87171] tabular-nums">
                                    {result.details.qr_details.upi.currency || 'INR'}{' '}
                                    {result.details.qr_details.upi.amount}
                                  </span>
                                </div>
                              )}
                              {result.details.qr_details.upi.note && (
                                <div className="flex items-center justify-between gap-3">
                                  <span className="text-[#7a8296]">{t.results.noteLabel}</span>
                                  <span className="text-[#a3a9b8] truncate max-w-[220px]">
                                    {result.details.qr_details.upi.note}
                                  </span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </Card>
                    )}

                    {result.details?.ocr_engine && (
                      <Card variant="default" className="p-6 space-y-3">
                        <div className="flex items-center gap-2 pb-3 border-b hairline">
                          <ScanSearch size={16} strokeWidth={1.5} className="text-[#34d399]" aria-hidden="true" />
                          <h2 className="text-[15px] font-medium text-[#eef0f5]">
                            {t.results.ocrTitle}
                          </h2>
                        </div>

                        <div className="space-y-2 text-[13px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#7a8296]">{t.results.ocrEngine}</span>
                            <span className="font-mono text-[#eef0f5]">
                              {result.details.ocr_engine}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#7a8296]">{t.results.extractedUrls}</span>
                            <span className="font-mono text-[#eef0f5] tabular-nums">
                              {result.details.extracted_urls?.length || 0}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#7a8296]">{t.results.privacyCleanup}</span>
                            <span className="font-mono text-[#34d399]">{t.results.imageDeleted}</span>
                          </div>
                        </div>
                      </Card>
                    )}

                    {result.details?.url_checks && (
                      <Card variant="default" className="p-6 space-y-3">
                        <div className="flex items-center gap-2 pb-3 border-b hairline">
                          <Lock size={16} strokeWidth={1.5} className="text-[#38bdf8]" aria-hidden="true" />
                          <h2 className="text-[15px] font-medium text-[#eef0f5]">
                            {t.results.urlChecksTitle}
                          </h2>
                        </div>

                        <div className="space-y-2 text-[13px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#7a8296]">{t.results.whoisAge}</span>
                            <span className="font-mono text-[#eef0f5] tabular-nums">
                              {result.details.url_checks.whois.status === 'ok'
                                ? `${result.details.url_checks.whois.domain_age_days} ${t.results.daysUnit}`
                                : result.details.url_checks.whois.status}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#7a8296]">{t.results.sslCert}</span>
                            <span className="font-mono text-[#eef0f5]">
                              {result.details.url_checks.ssl.status}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#7a8296]">{t.results.redirectHops}</span>
                            <span className="font-mono text-[#eef0f5] tabular-nums">
                              {result.details.url_checks.redirects.hops} (
                              {result.details.url_checks.redirects.status})
                            </span>
                          </div>
                        </div>
                      </Card>
                    )}

                    {result.details?.parsed_email && (
                      <Card variant="default" className="p-6 space-y-3">
                        <div className="flex items-center gap-2 pb-3 border-b hairline">
                          <Mail size={16} strokeWidth={1.5} className="text-[#38bdf8]" aria-hidden="true" />
                          <h2 className="text-[15px] font-medium text-[#eef0f5]">
                            {t.results.emailHeadersTitle}
                          </h2>
                        </div>

                        <div className="space-y-2 text-[13px]">
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-[#7a8296]">{t.results.senderLabel}</span>
                            <span className="font-mono text-[#eef0f5] truncate max-w-[230px]">
                              {result.details.parsed_email.sender_address || t.results.notDetected}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-[#7a8296]">{t.results.replyToLabel}</span>
                            <span className="font-mono text-[#eef0f5] truncate max-w-[230px]">
                              {result.details.parsed_email.reply_to_address || t.results.none}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <span className="text-[#7a8296]">{t.results.authChecksLabel}</span>
                            <div className="flex flex-wrap gap-1.5">
                              <Badge tone={result.details.parsed_email.spf_result === 'fail' ? 'danger' : 'neutral'}>
                                SPF: {result.details.parsed_email.spf_result || 'n/a'}
                              </Badge>
                              <Badge tone={result.details.parsed_email.dkim_result === 'fail' ? 'danger' : 'neutral'}>
                                DKIM: {result.details.parsed_email.dkim_result || 'n/a'}
                              </Badge>
                              <Badge tone={result.details.parsed_email.dmarc_result === 'fail' ? 'danger' : 'neutral'}>
                                DMARC: {result.details.parsed_email.dmarc_result || 'n/a'}
                              </Badge>
                            </div>
                          </div>
                        </div>
                      </Card>
                    )}
                  </div>
                )}
              </div>
            )
          })()}

          {/* Third row: What should you do? Section */}
          <WhatToDoSection result={result} onReportDomain={onReportDomain} />

          {/* Fourth row: Family Protection Mode (WhatsApp / Email alerts) */}
          <FamilyProtectionCard result={result} />

          {/* Fifth row: Matched India Scam Knowledge Base Advisories */}
          <ScamKnowledgeSection scams={result.related_scams} />
        </div>
      )}
    </section>
  )
}
