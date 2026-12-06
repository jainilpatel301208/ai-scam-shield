import { useState } from 'react'
import {
  AlertTriangle,
  AtSign,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  CornerDownRight,
  CreditCard,
  Gift,
  Globe,
  HelpCircle,
  KeyRound,
  Layers,
  Link2,
  MailWarning,
  Paperclip,
  Server,
  ShieldAlert,
  ShieldOff,
  Unlock,
  User,
  UserX,
} from 'lucide-react'
import { Card } from './ui/Card'
import { Badge } from './ui/Badge'
import { buildHighlightSpans, getFlagMetadata } from '../utils/flagCatalog'
import { useLanguage } from '../i18n/LanguageContext'

const ICON_MAP = {
  alertTriangle: AlertTriangle,
  atSign: AtSign,
  building: Building2,
  calendar: Calendar,
  clock: Clock,
  cornerDownRight: CornerDownRight,
  creditCard: CreditCard,
  gift: Gift,
  globe: Globe,
  keyRound: KeyRound,
  layers: Layers,
  link: Link2,
  mailWarning: MailWarning,
  paperclip: Paperclip,
  server: Server,
  shieldAlert: ShieldAlert,
  shieldOff: ShieldOff,
  unlock: Unlock,
  user: User,
  userX: UserX,
}

function getSeverityBadge(severity) {
  if (severity === 'critical') return { label: 'Critical', tone: 'danger' }
  if (severity === 'high') return { label: 'High', tone: 'danger' }
  if (severity === 'medium') return { label: 'Medium', tone: 'warn' }
  return { label: 'Low', tone: 'blue' }
}

function getMarkClass(severity) {
  if (severity === 'critical' || severity === 'high') {
    return 'bg-[#e5484d]/20 text-[#fecaca] border-b border-[#e5484d]/80'
  }
  if (severity === 'medium') {
    return 'bg-[#f59e0b]/20 text-[#fde68a] border-b border-[#f59e0b]/80'
  }
  return 'bg-[#38bdf8]/20 text-[#bae6fd] border-b border-[#38bdf8]/80'
}

function HighlightedTextBlock({ text, result, lang, labels }) {
  const spans = buildHighlightSpans(text, result)

  if (!text) return null

  const segments = []
  let cursor = 0

  spans.forEach((span, idx) => {
    if (span.start > cursor) {
      segments.push({
        type: 'text',
        key: `t-${idx}-${cursor}`,
        content: text.slice(cursor, span.start),
      })
    }
    const meta = span.flagName ? getFlagMetadata(span.flagName, lang) : null
    segments.push({
      type: 'mark',
      key: `m-${idx}-${span.start}`,
      content: text.slice(span.start, span.end),
      span: meta ? { ...span, title: meta.title, tooltip: meta.simpleTooltip } : span,
    })
    cursor = span.end
  })

  if (cursor < text.length) {
    segments.push({
      type: 'text',
      key: `t-end-${cursor}`,
      content: text.slice(cursor),
    })
  }

  return (
    <div className="rounded-[12px] bg-[#07080d] border hairline p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b hairline">
        <span className="font-mono text-[12px] text-[#7a8296]">
          {labels.highlightedHeader}
        </span>
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-[#a3a9b8]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-[2px] bg-[#e5484d]" aria-hidden="true" />
            {labels.legendHigh}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-[2px] bg-[#f59e0b]" aria-hidden="true" />
            {labels.legendMedium}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-[2px] bg-[#38bdf8]" aria-hidden="true" />
            {labels.legendLow}
          </span>
        </div>
      </div>

      <p className="font-mono text-[13px] leading-6 text-[#eef0f5] whitespace-pre-wrap break-words">
        {segments.map((seg) => {
          if (seg.type === 'text') {
            return <span key={seg.key}>{seg.content}</span>
          }

          return (
            <span key={seg.key} className="relative inline group">
              <mark
                tabIndex={0}
                className={`rounded-[4px] px-1 py-0.5 cursor-help focus:outline-2 focus:outline-offset-1 focus:outline-[#38bdf8] ${getMarkClass(
                  seg.span.severity,
                )}`}
              >
                {seg.content}
              </mark>
              {/* Hover / keyboard focus tooltip for inline mark */}
              <span
                role="tooltip"
                className="pointer-events-none opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0 transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] absolute left-0 bottom-full mb-2 z-30 w-64 max-w-[calc(100vw-3rem)] rounded-[10px] bg-[#1a1e28] border hairline-strong p-3 text-left font-sans shadow-[0_12px_32px_rgba(0,0,0,0.6)]"
              >
                <span className="block text-[12px] font-medium text-[#eef0f5]">
                  {seg.span.title}
                </span>
                <span className="mt-1 block text-[12px] leading-4 text-[#a3a9b8]">
                  {seg.span.tooltip}
                </span>
              </span>
            </span>
          )
        })}
      </p>
    </div>
  )
}

function RedFlagCard({ card, labels }) {
  const [tooltipPinned, setTooltipPinned] = useState(false)
  const IconComponent = ICON_MAP[card.icon] || AlertTriangle
  const sev = getSeverityBadge(card.severity)
  const sevLabel = labels.severities[card.severity] || sev.label

  return (
    <div className="relative rounded-[12px] bg-[#07080d] border hairline p-4 transition-colors duration-150 hover:border-[#eef0f5]/15">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#1a1e28] border hairline">
            <IconComponent
              size={16}
              strokeWidth={1.5}
              className={
                sev.tone === 'danger'
                  ? 'text-[#f87171]'
                  : sev.tone === 'warn'
                    ? 'text-[#f59e0b]'
                    : 'text-[#38bdf8]'
              }
              aria-hidden="true"
            />
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[14px] font-medium text-[#eef0f5]">{card.title}</h3>
              <Badge tone={sev.tone}>{sevLabel}</Badge>
            </div>
            <p className="text-[13px] leading-5 text-[#a3a9b8]">{card.reason}</p>
            {card.snippet && (
              <p className="font-mono text-[11px] text-[#7a8296] truncate">
                {labels.matchedPrefix} “{card.snippet}”
              </p>
            )}
          </div>
        </div>

        {/* Hover / Focus / Tap simple-language tooltip trigger */}
        <div
          className="relative group shrink-0"
          onMouseLeave={() => setTooltipPinned(false)}
        >
          <button
            type="button"
            onClick={() => setTooltipPinned((prev) => !prev)}
            aria-label={`${labels.explainAria}: ${card.title}`}
            aria-expanded={tooltipPinned}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[#7a8296] hover:text-[#eef0f5] hover:bg-[#1a1e28] cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8]"
          >
            <HelpCircle size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>

          <div
            role="tooltip"
            className={`absolute right-0 bottom-full mb-2 z-30 w-72 max-w-[calc(100vw-3rem)] rounded-[10px] bg-[#1a1e28] border hairline-strong p-3.5 shadow-[0_12px_32px_rgba(0,0,0,0.65)] transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              tooltipPinned
                ? 'opacity-100 translate-y-0 pointer-events-auto'
                : 'opacity-0 translate-y-1 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0'
            }`}
          >
            <p className="text-[12px] font-medium text-[#eef0f5]">
              {labels.inSimpleWords}
            </p>
            <p className="mt-1 text-[12px] leading-5 text-[#a3a9b8]">
              {card.simpleTooltip}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

function buildFlagCards(result, lang) {
  const cards = []
  const ruleFlags = result.rule_engine?.triggered_flags || []
  const seenSnippets = new Set()

  for (const flag of ruleFlags) {
    const meta = getFlagMetadata(flag.name, lang)
    if (flag.matched_text) {
      seenSnippets.add(flag.matched_text.toLowerCase())
    }
    cards.push({
      key: `rule-${flag.name}-${flag.matched_text}`,
      title: meta.title,
      icon: meta.icon,
      severity: flag.severity || 'medium',
      reason: flag.short_reason,
      snippet: flag.matched_text,
      simpleTooltip: meta.simpleTooltip,
    })
  }

  // Append AI-detected red flags if they add distinct quoted snippets not already covered
  for (const item of result.red_flags || []) {
    const snippetLower = (item.snippet || '').toLowerCase()
    const alreadyCovered = [...seenSnippets].some(
      (s) => s.includes(snippetLower) || snippetLower.includes(s),
    )
    if (alreadyCovered) continue

    cards.push({
      key: `ai-${item.snippet}`,
      title: lang === 'hi' ? 'संदिग्ध वाक्य' : 'Suspicious wording',
      icon: 'alertTriangle',
      severity: result.risk_level === 'Dangerous' ? 'high' : 'medium',
      reason: item.reason,
      snippet: item.snippet,
      simpleTooltip: item.reason,
    })
  }

  return cards
}

export function WhyRiskyPanel({ result, originalText }) {
  const { lang, t } = useLanguage()
  const cards = buildFlagCards(result, lang)
  const displayOriginal = originalText || result.details?.url || ''

  return (
    <Card variant="default" className="p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b hairline">
        <div className="flex items-center gap-2.5">
          <AlertTriangle size={18} strokeWidth={1.5} className="text-[#38bdf8]" aria-hidden="true" />
          <div>
            <h2 className="text-[16px] font-medium text-[#eef0f5]">{t.whyRisky.title}</h2>
            <p className="text-[12px] text-[#7a8296]">{t.whyRisky.subtitle}</p>
          </div>
        </div>

        <Badge tone={cards.length > 0 ? 'blue' : 'green'}>
          {cards.length}{' '}
          {cards.length === 1 ? t.whyRisky.redFlagSingular : t.whyRisky.redFlagPlural}
        </Badge>
      </div>

      {/* Original text with colored highlight marks */}
      {displayOriginal && (
        <HighlightedTextBlock
          text={displayOriginal}
          result={result}
          lang={lang}
          labels={t.whyRisky}
        />
      )}

      {/* Red flag cards */}
      {cards.length > 0 ? (
        <div className="grid grid-cols-1 gap-3">
          {cards.map((card) => (
            <RedFlagCard key={card.key} card={card} labels={t.whyRisky} />
          ))}
        </div>
      ) : (
        <div className="rounded-[12px] bg-[#07080d] border hairline p-4 flex items-center gap-3">
          <CheckCircle2 size={18} strokeWidth={1.5} className="text-[#34d399] shrink-0" aria-hidden="true" />
          <p className="text-[13px] text-[#a3a9b8]">{t.whyRisky.noFlagsText}</p>
        </div>
      )}
    </Card>
  )
}
