import { useEffect, useState } from 'react'
import { Navbar } from './components/Navbar'
import { Footer } from './components/Footer'
import { HomePage } from './pages/HomePage'
import { AnalyzePage } from './pages/AnalyzePage'
import { ResultsPage } from './pages/ResultsPage'
import { ReportPage } from './pages/ReportPage'
import { LearnPage } from './pages/LearnPage'
import { HistoryPage } from './pages/HistoryPage'
import { AboutPage } from './pages/AboutPage'
import { useLanguage } from './i18n/LanguageContext'
import { maskSensitiveText, sanitizeValueForStorage } from './utils/privacyMasker'
import {
  analyzeEmail,
  analyzeMessage,
  analyzeQrImage,
  analyzeQrPayload,
  analyzeScreenshot,
  analyzeUrl,
  analyzeVoice,
} from './services/api'

const HISTORY_STORAGE_KEY = 'ai_scam_shield_history_v1'
const AUTO_DELETE_STORAGE_KEY = 'ai_scam_shield_auto_delete_v1'

const SAMPLE_RESULT_PREVIEW = {
  channel: 'message',
  final_risk_score: 86,
  risk_level: 'Dangerous',
  scam_type: 'phishing',
  confidence: 91,
  explanation:
    'This message impersonates a parcel delivery notice and pressures you with a 24-hour deadline to pay a small customs fee. The link leads to an unofficial .support domain designed to steal payment card details.',
  red_flags: [
    {
      snippet: 'https://usps-customs-fee.support/track',
      reason: 'Lookalike domain unrelated to the official usps.com website.',
    },
    {
      snippet: 'within 24 hours',
      reason: 'Artificial urgency pressures quick action before verifying.',
    },
    {
      snippet: 'unpaid $1.99 customs fee',
      reason: 'Micro-fee lure used to capture full credit or debit card details.',
    },
  ],
  recommended_actions: [
    'Do not open the link or enter card details.',
    'Check parcel tracking directly on the official carrier website.',
    'Forward the message to 7726 (SPAM) and block the sender.',
  ],
  rule_engine: {
    raw_score: 83,
    normalized_score: 97.65,
    triggered_flags: [
      {
        name: 'authority_impersonation',
        matched_text: 'USPS',
        severity: 'medium',
        severity_weight: 18,
        short_reason: 'Claims to be a courier service to gain false trust.',
      },
      {
        name: 'urgency_words',
        matched_text: 'within 24 hours',
        severity: 'low',
        severity_weight: 12,
        short_reason: 'Uses artificial time pressure to rush you.',
      },
      {
        name: 'money_or_gift_card_request',
        matched_text: 'customs fee',
        severity: 'high',
        severity_weight: 28,
        short_reason: 'Requests an upfront fee.',
      },
      {
        name: 'suspicious_link',
        matched_text: 'https://usps-customs-fee.support/track',
        severity: 'high',
        severity_weight: 25,
        short_reason: 'Uses a high-abuse .support domain with hyphenated spoof keywords.',
      },
    ],
  },
  score_breakdown: {
    rule_weight: 0.55,
    llm_weight: 0.45,
    effective_llm_risk: 91,
    blended_score: 94.66,
    false_positive_adjustments: [],
    final_risk_score: 86,
  },
  ai_provider: 'gemini',
  used_fallback: false,
  details: null,
}

const SAMPLE_ORIGINAL_TEXT =
  'USPS: Your parcel #9405 is held due to an unpaid $1.99 customs fee. Confirm your address within 24 hours: https://usps-customs-fee.support/track'

function formatSubmittedText(channel, payload) {
  if (!payload) return ''
  if (channel === 'message') {
    return payload.sender ? `From: ${payload.sender}\n${payload.message}` : payload.message
  }
  if (channel === 'url') {
    return payload.url || ''
  }
  if (channel === 'email') {
    if (payload.raw_email) return payload.raw_email
    const lines = []
    if (payload.sender) lines.push(`From: ${payload.sender}`)
    if (payload.subject) lines.push(`Subject: ${payload.subject}`)
    if (payload.body) lines.push('', payload.body)
    return lines.join('\n')
  }
  if (channel === 'screenshot') {
    return payload.file?.name || ''
  }
  if (channel === 'qr') {
    return payload.payload || payload.file?.name || ''
  }
  if (channel === 'voice') {
    return payload.file?.name || ''
  }
  return ''
}

function loadSavedHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function loadAutoDeletePref() {
  try {
    return localStorage.getItem(AUTO_DELETE_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

function summarizeInput(channel, payload) {
  if (channel === 'message') return payload.message
  if (channel === 'url') return payload.url
  if (channel === 'email') {
    return payload.subject || payload.sender || payload.raw_email || payload.body || 'Email inspection'
  }
  if (channel === 'screenshot') return payload.file?.name || 'Uploaded screenshot'
  if (channel === 'qr') return payload.payload || payload.file?.name || 'QR code scan'
  if (channel === 'voice') return payload.file?.name || 'Voice/Call recording'
  return 'Inspection'
}

function App() {
  const { lang } = useLanguage()
  const [activePage, setActivePage] = useState('home')
  const [analyzeTab, setAnalyzeTab] = useState('message')

  const [analysisResult, setAnalysisResult] = useState(null)
  const [originalSubmittedText, setOriginalSubmittedText] = useState('')
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysisError, setAnalysisError] = useState(null)
  const [lastRequest, setLastRequest] = useState(null)
  const [history, setHistory] = useState(loadSavedHistory)
  const [autoDeleteAfterAnalysis, setAutoDeleteAfterAnalysis] = useState(loadAutoDeletePref)
  const [reportPrefill, setReportPrefill] = useState(null)

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 20)))
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [history])

  useEffect(() => {
    try {
      localStorage.setItem(AUTO_DELETE_STORAGE_KEY, String(autoDeleteAfterAnalysis))
    } catch {
      // Ignore storage errors cleanly
    }
  }, [autoDeleteAfterAnalysis])

  const handleOpenAnalyze = (tab = 'message') => {
    setAnalyzeTab(tab)
    setActivePage('analyze')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleNavigate = (page) => {
    setActivePage(page)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleOpenReportDomain = (domain, scamType) => {
    setReportPrefill({ domain, scamType })
    setActivePage('report')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const executeAnalysis = async (channel, payload) => {
    const submittedText = formatSubmittedText(channel, payload)
    setLastRequest({ channel, payload })
    setOriginalSubmittedText(submittedText)
    setAnalyzeTab(channel)
    setAnalysisError(null)
    setIsAnalyzing(true)
    setActivePage('results')
    window.scrollTo({ top: 0, behavior: 'smooth' })

    try {
      let data
      if (channel === 'message') {
        data = await analyzeMessage({ ...payload, language: lang })
      } else if (channel === 'email') {
        data = await analyzeEmail({ ...payload, language: lang })
      } else if (channel === 'url') {
        data = await analyzeUrl({ ...payload, language: lang })
      } else if (channel === 'qr') {
        data = payload.payload
          ? await analyzeQrPayload({ ...payload, language: lang })
          : await analyzeQrImage({ ...payload, language: lang })
      } else if (channel === 'voice') {
        data = await analyzeVoice({ ...payload, language: lang })
      } else {
        data = await analyzeScreenshot({ ...payload, language: lang })
      }

      const resolvedOriginalText =
        data.details?.voice_details?.transcript ||
        data.details?.qr_details?.decoded_payload ||
        data.details?.ocr_text ||
        submittedText
      setOriginalSubmittedText(resolvedOriginalText)
      setAnalysisResult(data)

      if (!autoDeleteAfterAnalysis) {
        const rawPreview = (
          data.details?.voice_details?.transcript ||
          data.details?.qr_details?.decoded_payload ||
          data.details?.ocr_text ||
          summarizeInput(channel, payload)
        ).slice(0, 120)

        const entry = {
          id: `SCN-${String(Date.now()).slice(-4)}`,
          channelKey: channel,
          channel:
            channel === 'url'
              ? 'URL/Website'
              : channel === 'qr'
                ? 'QR Code'
                : channel === 'voice'
                  ? 'Voice/Call'
                  : channel.charAt(0).toUpperCase() + channel.slice(1),
          preview: maskSensitiveText(rawPreview),
          score: data.final_risk_score,
          riskLevel: data.risk_level,
          scamType: data.scam_type,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          originalText: maskSensitiveText(resolvedOriginalText),
          result: sanitizeValueForStorage(data),
        }
        setHistory((prev) => [entry, ...prev].slice(0, 20))
      }
    } catch (err) {
      setAnalysisError(err?.message || 'Unexpected error while analyzing content.')
    } finally {
      setIsAnalyzing(false)
    }
  }

  const handleRetry = () => {
    if (lastRequest) {
      executeAnalysis(lastRequest.channel, lastRequest.payload)
    }
  }

  const handleOpenSavedResult = (entry) => {
    setAnalysisError(null)
    setIsAnalyzing(false)
    setOriginalSubmittedText(
      entry.originalText ||
        entry.result?.details?.voice_details?.transcript ||
        entry.result?.details?.qr_details?.decoded_payload ||
        entry.result?.details?.url ||
        '',
    )
    setAnalysisResult(entry.result)
    setActivePage('results')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0b0d14] text-[#eef0f5]">
      <Navbar activePage={activePage} onNavigate={handleNavigate} />

      <main className="flex-1">
        {activePage === 'home' && (
          <HomePage
            onOpenAnalyze={handleOpenAnalyze}
            onOpenLearn={() => handleNavigate('learn')}
          />
        )}
        {activePage === 'analyze' && (
          <AnalyzePage
            key={analyzeTab}
            initialTab={analyzeTab}
            initialDraft={lastRequest?.channel === analyzeTab ? lastRequest.payload : null}
            onRunAnalysis={executeAnalysis}
            lastResult={analysisResult}
            onViewLastResult={() => handleNavigate('results')}
          />
        )}
        {activePage === 'results' && (
          <ResultsPage
            result={analysisResult}
            originalText={originalSubmittedText}
            isLoading={isAnalyzing}
            error={analysisError}
            channel={lastRequest?.channel || analysisResult?.channel || analyzeTab}
            autoDeleteAfterAnalysis={autoDeleteAfterAnalysis}
            onRetry={lastRequest ? handleRetry : null}
            onBackToAnalyze={() => handleOpenAnalyze(lastRequest?.channel || analyzeTab)}
            onNewScan={() => handleOpenAnalyze('message')}
            onReportDomain={handleOpenReportDomain}
            onLoadSamplePreview={() => {
              setAnalysisError(null)
              setOriginalSubmittedText(SAMPLE_ORIGINAL_TEXT)
              setAnalysisResult(SAMPLE_RESULT_PREVIEW)
            }}
          />
        )}
        {activePage === 'report' && (
          <ReportPage
            prefill={reportPrefill}
            onScanUrl={(url) => executeAnalysis('url', { url })}
          />
        )}
        {activePage === 'learn' && <LearnPage onOpenAnalyze={handleOpenAnalyze} />}
        {activePage === 'history' && (
          <HistoryPage
            history={history}
            autoDeleteAfterAnalysis={autoDeleteAfterAnalysis}
            onToggleAutoDelete={setAutoDeleteAfterAnalysis}
            onOpenAnalyze={handleOpenAnalyze}
            onOpenResult={handleOpenSavedResult}
            onDeleteItem={(id) => setHistory((prev) => prev.filter((item) => item.id !== id))}
            onClearHistory={() => setHistory([])}
          />
        )}
        {activePage === 'about' && <AboutPage />}
      </main>

      <Footer onNavigate={handleNavigate} />
    </div>
  )
}

export default App
