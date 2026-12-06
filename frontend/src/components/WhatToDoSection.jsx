import { useEffect, useState } from 'react'
import {
  Check,
  CheckCircle2,
  Compass,
  Copy,
  ExternalLink,
  Flag,
  Phone,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import { Card } from './ui/Card'
import { Badge } from './ui/Badge'
import { Button } from './ui/Button'
import { buildFamilyWarningText, getTailoredGuidance } from '../utils/guidanceCatalog'
import { useLanguage } from '../i18n/LanguageContext'

async function copyTextSafely(text) {
  if (navigator?.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return
  }
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  document.execCommand('copy')
  document.body.removeChild(textarea)
}

export function WhatToDoSection({ result, onReportDomain }) {
  const { lang, t } = useLanguage()
  const [copied, setCopied] = useState(false)
  const guidance = getTailoredGuidance(result, lang)
  const reportableDomain =
    result?.details?.hostname ||
    result?.details?.extracted_urls?.[0] ||
    result?.details?.url ||
    ''

  useEffect(() => {
    if (!copied) return undefined
    const timer = setTimeout(() => setCopied(false), 2500)
    return () => clearTimeout(timer)
  }, [copied])

  const handleCopyWarning = async () => {
    try {
      await copyTextSafely(buildFamilyWarningText(result, lang))
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  const scamLabel = t.scamTypes[result?.scam_type] || result?.scam_type || ''

  return (
    <Card variant="default" className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b hairline">
        <div className="flex items-center gap-2.5">
          <ShieldCheck size={18} strokeWidth={1.5} className="text-[#34d399]" aria-hidden="true" />
          <div>
            <h2 className="text-[18px] font-medium text-[#eef0f5]">{t.whatToDo.title}</h2>
            <p className="text-[13px] text-[#7a8296]">{t.whatToDo.subtitle}</p>
          </div>
        </div>

        <Badge tone={result?.scam_type === 'safe' ? 'green' : 'blue'}>
          {t.whatToDo.tailoredFor} {scamLabel}
        </Badge>
      </div>

      {/* Don't and Do columns */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-[12px] bg-[#07080d] border hairline p-5 space-y-3.5">
          <div className="flex items-center gap-2">
            <XCircle size={17} strokeWidth={1.5} className="text-[#f87171]" aria-hidden="true" />
            <h3 className="text-[15px] font-medium text-[#eef0f5]">{t.whatToDo.dontTitle}</h3>
          </div>
          <ul className="space-y-2.5">
            {guidance.donts.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2.5 text-[13px] leading-5 text-[#a3a9b8]"
              >
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#e5484d]"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-[12px] bg-[#07080d] border hairline p-5 space-y-3.5">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={17} strokeWidth={1.5} className="text-[#34d399]" aria-hidden="true" />
            <h3 className="text-[15px] font-medium text-[#eef0f5]">{t.whatToDo.doTitle}</h3>
          </div>
          <ul className="space-y-2.5">
            {guidance.dos.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2.5 text-[13px] leading-5 text-[#a3a9b8]"
              >
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#34d399]"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Safe alternative callout */}
      <div className="rounded-[12px] bg-[#1a1e28]/60 border border-[#34d399]/25 p-4 sm:p-5 flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#34d399]/10 border border-[#34d399]/25">
          <Compass size={16} strokeWidth={1.5} className="text-[#34d399]" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h3 className="text-[14px] font-medium text-[#eef0f5]">
            {t.whatToDo.safeAlternativeTitle}
          </h3>
          <p className="text-[13px] leading-5 text-[#a3a9b8]">{guidance.safeAlternative}</p>
        </div>
      </div>

      {/* Action buttons */}
      <div className="pt-2 flex flex-wrap items-center gap-3">
        <a
          href="https://cybercrime.gov.in"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-[8px] bg-[#eef0f5] text-[#0b0d14] hover:bg-[#ffffff] text-[14px] font-medium whitespace-nowrap transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8]"
        >
          <span>{t.whatToDo.reportPortal}</span>
          <ExternalLink size={15} strokeWidth={1.5} aria-hidden="true" />
        </a>

        <a
          href="tel:1930"
          className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-[8px] bg-[#1a1e28] text-[#eef0f5] border hairline-strong hover:bg-[#222734] text-[14px] font-medium whitespace-nowrap shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8]"
        >
          <Phone size={15} strokeWidth={1.5} className="text-[#38bdf8]" aria-hidden="true" />
          <span>{t.whatToDo.callHelpline}</span>
        </a>

        <Button
          type="button"
          size="md"
          variant="secondary"
          onClick={handleCopyWarning}
        >
          {copied ? (
            <>
              <Check size={15} strokeWidth={1.5} className="text-[#34d399]" aria-hidden="true" />
              <span className="text-[#34d399]">{t.whatToDo.copiedFamily}</span>
            </>
          ) : (
            <>
              <Copy size={15} strokeWidth={1.5} className="text-[#a3a9b8]" aria-hidden="true" />
              <span>{t.whatToDo.copyFamily}</span>
            </>
          )}
        </Button>

        {onReportDomain && result?.risk_level !== 'Safe' && reportableDomain && (
          <Button
            type="button"
            size="md"
            variant="secondary"
            onClick={() => onReportDomain(reportableDomain, result?.scam_type)}
          >
            <Flag size={15} strokeWidth={1.5} className="text-[#f59e0b]" aria-hidden="true" />
            <span>{t.whatToDo.reportDomainBtn}</span>
          </Button>
        )}
      </div>
    </Card>
  )
}
