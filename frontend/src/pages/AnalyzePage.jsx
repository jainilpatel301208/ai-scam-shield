import { useState } from 'react'
import {
  AlertCircle,
  Globe,
  Image as ImageIcon,
  Mail,
  MessageSquare,
  Mic,
  QrCode,
  RotateCcw,
  ScanSearch,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { Tabs } from '../components/ui/Tabs'
import { InspectionPreviewCard } from '../components/InspectionPreviewCard'
import { QrScannerInput } from '../components/QrScannerInput'
import { VoiceUploadInput } from '../components/VoiceUploadInput'
import { useLanguage } from '../i18n/LanguageContext'

const TAB_ICONS = {
  message: MessageSquare,
  email: Mail,
  url: Globe,
  screenshot: ImageIcon,
  qr: QrCode,
  voice: Mic,
}

const SAMPLE_DATA = {
  en: {
    message: {
      sender: '+1 (844) 555-0192',
      body: 'USPS: Your parcel #9405 is held due to an unpaid $1.99 customs fee. Confirm your address within 24 hours: https://usps-customs-fee.support/track',
    },
    email: {
      sender: '"SBI Security" <alert@gmail.com>',
      subject: 'URGENT: Action required - account suspended within 24 hours',
      body: 'Dear Valued Customer,\nYour account has been restricted due to pending KYC. Verify immediately at https://sbi-kyc-update.xyz/login or review statement_2026.pdf.exe.',
    },
    url: {
      url: 'https://sbi-kyc-update.xyz/login',
    },
  },
  hi: {
    message: {
      sender: '+91 98200 11223',
      body: 'SBI KYC अपडेट: आपका खाता 24 घंटे में बंद हो जाएगा। तुरंत KYC पूरा करें और OTP भेजें: https://sbi-kyc-update.xyz/login',
    },
    email: {
      sender: '"SBI Security" <alert@gmail.com>',
      subject: 'URGENT: तुरंत कार्रवाई करें — आपका खाता बंद हो सकता है',
      body: 'प्रिय ग्राहक,\nतुरंत केवाईसी अपडेट करें अन्यथा खाता बंद हो जाएगा। लिंक खोलें: https://sbi-kyc-update.xyz/login',
    },
    url: {
      url: 'https://sbi-kyc-update.xyz/login',
    },
  },
}

const SAMPLE_PREVIEWS = {
  message: {
    sourceLabel: 'Message',
    riskScore: 88,
    verdict: 'Dangerous',
    excerpt:
      'USPS: Parcel #9405 is held due to an unpaid $1.99 customs fee. Confirm address within 24h at usps-customs-fee.support',
    signals: [
      { label: 'Lookalike domain', detail: 'usps-customs-fee[.]support is unrelated to usps.com' },
      { label: 'Artificial urgency', detail: '24-hour deadline pressures quick action without verifying' },
      { label: 'Micro-fee lure', detail: 'Small $1.99 charge is a pretext to harvest card numbers' },
    ],
    actions: [
      'Do not tap the link or enter card details',
      'Check tracking directly on the official carrier site',
      'Report as spam and block the sender number',
    ],
  },
  email: {
    sourceLabel: 'Email',
    riskScore: 92,
    verdict: 'Dangerous',
    excerpt:
      'From: "SBI Security" <alert@gmail.com> — Account suspended within 24 hours. Verify at sbi-kyc-update.xyz',
    signals: [
      { label: 'Sender mismatch', detail: 'Claims to be SBI Security but uses gmail.com' },
      { label: 'Account lockout threat', detail: '24-hour suspension threat induces panic' },
      { label: 'Double-extension file', detail: 'References statement_2026.pdf.exe executable disguise' },
    ],
    actions: [
      'Do not click links or open attachments',
      'Check KYC status only inside the official SBI app',
      'Mark the message as phishing in your inbox',
    ],
  },
  url: {
    sourceLabel: 'URL/Website',
    riskScore: 95,
    verdict: 'Dangerous',
    excerpt: 'https://sbi-kyc-update.xyz/login',
    signals: [
      { label: 'Brand lookalike', detail: 'Uses SBI branding inside an unofficial .xyz domain' },
      { label: 'Suspicious TLD', detail: '.xyz top-level domain is frequently abused in phishing' },
      { label: 'Hyphen spoof keywords', detail: 'Combines kyc and update inside hostname' },
    ],
    actions: [
      'Close the page without entering login credentials',
      'Navigate to sbi.co.in manually via a trusted bookmark',
      'If you already entered details, change your password and alert your bank',
    ],
  },
  screenshot: {
    sourceLabel: 'Screenshot',
    riskScore: 81,
    verdict: 'Dangerous',
    excerpt: 'Uploaded screenshot: "Congratulations, you won a $1,000 gift card — pay $4.95 shipping to claim."',
    signals: [
      { label: 'Advance-fee pattern', detail: 'Requires shipping or processing fee to claim an unsolicited prize' },
      { label: 'Brand impersonation', detail: 'Mimics retail branding without verified domain context' },
      { label: 'Countdown pressure', detail: 'Timer claims offer expires in minutes' },
    ],
    actions: [
      'Do not submit payment or personal identity details',
      'Verify promotions only on the company’s official domain',
      'Close the popup or browser tab and clear site notifications if enabled',
    ],
  },
  qr: {
    sourceLabel: 'QR Code',
    riskScore: 94,
    verdict: 'Dangerous',
    excerpt: 'upi://pay?pa=cashback-refund@ybl&pn=Instant%20Refund&am=2499&tn=Receive%20Cashback',
    signals: [
      { label: 'Fake receive lure', detail: 'Claims "Receive Cashback", but upi://pay always debits money' },
      { label: 'Preset debit amount', detail: 'Requests an outgoing payment of INR 2,499' },
      { label: 'Unverified payee', detail: 'Uses refund wording without a verified merchant code' },
    ],
    actions: [
      'Never scan a QR code or enter your UPI PIN to receive money',
      'Close your payment app immediately if a PIN screen appears',
      'Report the sender and QR image on cybercrime.gov.in',
    ],
  },
  voice: {
    sourceLabel: 'Voice/Call',
    riskScore: 96,
    verdict: 'Dangerous',
    excerpt:
      '"This is CBI Cyber Cell. You are under digital arrest. Stay on the call, do not tell your family, and install AnyDesk."',
    signals: [
      { label: 'Fake authority & arrest', detail: 'Impersonates CBI Cyber Cell with digital arrest threat' },
      { label: 'Isolation & secrecy', detail: 'Orders victim to stay on call and not inform family' },
      { label: 'Remote access app', detail: 'Demands installing AnyDesk for remote control' },
    ],
    actions: [
      'Hang up immediately—police never conduct digital arrests on calls',
      'Do not install AnyDesk, TeamViewer, or share screen codes',
      'Call 1930 and report the caller number on cybercrime.gov.in',
    ],
  },
}

export function AnalyzePage({
  initialTab = 'message',
  initialDraft = null,
  onRunAnalysis,
  lastResult,
  onViewLastResult,
}) {
  const { lang, t } = useLanguage()
  const [activeTab, setActiveTab] = useState(initialTab)
  const [showSampleReport, setShowSampleReport] = useState(false)
  const [formError, setFormError] = useState('')

  const [messageSender, setMessageSender] = useState(
    initialTab === 'message' && initialDraft?.sender ? initialDraft.sender : '',
  )
  const [messageBody, setMessageBody] = useState(
    initialTab === 'message' && initialDraft?.message ? initialDraft.message : '',
  )

  const [emailSender, setEmailSender] = useState(
    initialTab === 'email' && initialDraft?.sender ? initialDraft.sender : '',
  )
  const [emailSubject, setEmailSubject] = useState(
    initialTab === 'email' && initialDraft?.subject ? initialDraft.subject : '',
  )
  const [emailBody, setEmailBody] = useState(
    initialTab === 'email' ? initialDraft?.raw_email || initialDraft?.body || '' : '',
  )

  const [urlInput, setUrlInput] = useState(
    initialTab === 'url' && initialDraft?.url ? initialDraft.url : '',
  )
  const [urlContextIdx, setUrlContextIdx] = useState(0)

  const [screenshotFile, setScreenshotFile] = useState(null)
  const [screenshotPreviewUrl, setScreenshotPreviewUrl] = useState('')
  const [dragActive, setDragActive] = useState(false)

  const [qrFile, setQrFile] = useState(null)
  const [qrPreviewUrl, setQrPreviewUrl] = useState('')
  const [expectingToReceive, setExpectingToReceive] = useState(false)

  const [audioFile, setAudioFile] = useState(null)
  const [audioPreviewUrl, setAudioPreviewUrl] = useState('')
  const [audioLanguageHint, setAudioLanguageHint] = useState('auto')

  const analyzeTabs = ['message', 'email', 'url', 'screenshot', 'qr', 'voice'].map((id) => ({
    id,
    label: t.analyze.tabs[id],
    icon: TAB_ICONS[id],
  }))

  const handleLoadSample = () => {
    setFormError('')
    const sampleSet = SAMPLE_DATA[lang] || SAMPLE_DATA.en
    if (activeTab === 'message') {
      setMessageSender(sampleSet.message.sender)
      setMessageBody(sampleSet.message.body)
    } else if (activeTab === 'email') {
      setEmailSender(sampleSet.email.sender)
      setEmailSubject(sampleSet.email.subject)
      setEmailBody(sampleSet.email.body)
    } else if (activeTab === 'url') {
      setUrlInput(sampleSet.url.url)
      setUrlContextIdx(0)
    }
  }

  const handleResetCurrent = () => {
    setFormError('')
    if (activeTab === 'message') {
      setMessageSender('')
      setMessageBody('')
    } else if (activeTab === 'email') {
      setEmailSender('')
      setEmailSubject('')
      setEmailBody('')
    } else if (activeTab === 'url') {
      setUrlInput('')
      setUrlContextIdx(0)
    } else if (activeTab === 'screenshot') {
      if (screenshotPreviewUrl) URL.revokeObjectURL(screenshotPreviewUrl)
      setScreenshotFile(null)
      setScreenshotPreviewUrl('')
    } else if (activeTab === 'qr') {
      if (qrPreviewUrl) URL.revokeObjectURL(qrPreviewUrl)
      setQrFile(null)
      setQrPreviewUrl('')
      setExpectingToReceive(false)
    } else if (activeTab === 'voice') {
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl)
      setAudioFile(null)
      setAudioPreviewUrl('')
      setAudioLanguageHint('auto')
    }
    setShowSampleReport(false)
  }

  const _validateImageFile = (file) => {
    if (!file) return false
    const allowed = ['image/png', 'image/jpeg', 'image/webp']
    if (!allowed.includes(file.type)) {
      setFormError(t.analyze.errors.invalidImageType)
      return false
    }
    if (file.size > 10 * 1024 * 1024) {
      setFormError(t.analyze.errors.oversizedImage)
      return false
    }
    setFormError('')
    return true
  }

  const handleFileSelect = (file) => {
    if (!_validateImageFile(file)) return
    if (screenshotPreviewUrl) URL.revokeObjectURL(screenshotPreviewUrl)
    setScreenshotFile(file)
    setScreenshotPreviewUrl(URL.createObjectURL(file))
  }

  const handleQrFileSelect = (file) => {
    if (!_validateImageFile(file)) return
    if (qrPreviewUrl) URL.revokeObjectURL(qrPreviewUrl)
    setQrFile(file)
    setQrPreviewUrl(URL.createObjectURL(file))
  }

  const handleClearQrFile = () => {
    if (qrPreviewUrl) URL.revokeObjectURL(qrPreviewUrl)
    setQrFile(null)
    setQrPreviewUrl('')
    setFormError('')
  }

  const handleAudioFileSelect = (file) => {
    if (!file) return
    const validExt = /\.(mp3|wav|m4a|ogg|opus|webm|aac|flac|mp4)$/i.test(file.name || '')
    const validMime = file.type.startsWith('audio/') || file.type === 'video/webm' || file.type === 'application/ogg'
    if (!validExt && !validMime) {
      setFormError(t.analyze.errors.invalidAudioType)
      return
    }
    if (file.size > 25 * 1024 * 1024) {
      setFormError(t.analyze.errors.oversizedAudio)
      return
    }
    setFormError('')
    if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl)
    setAudioFile(file)
    setAudioPreviewUrl(URL.createObjectURL(file))
  }

  const handleClearAudioFile = () => {
    if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl)
    setAudioFile(null)
    setAudioPreviewUrl('')
    setFormError('')
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setDragActive(false)
    const dropped = e.dataTransfer.files?.[0]
    handleFileSelect(dropped)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    setFormError('')

    if (activeTab === 'message') {
      if (!messageBody.trim()) {
        setFormError(t.analyze.errors.emptyMessage)
        return
      }
      onRunAnalysis('message', {
        message: messageBody.trim(),
        sender: messageSender.trim() || null,
      })
      return
    }

    if (activeTab === 'email') {
      const hasAnyEmailContent = emailSender.trim() || emailSubject.trim() || emailBody.trim()
      if (!hasAnyEmailContent) {
        setFormError(t.analyze.errors.emptyEmail)
        return
      }
      const looksLikeRawHeaders =
        !emailSender.trim() &&
        !emailSubject.trim() &&
        /^(?:from|reply-to|subject|authentication-results|received-spf):/im.test(emailBody.trim())

      if (looksLikeRawHeaders) {
        onRunAnalysis('email', { raw_email: emailBody.trim() })
      } else {
        onRunAnalysis('email', {
          sender: emailSender.trim() || null,
          subject: emailSubject.trim() || null,
          body: emailBody.trim() || null,
        })
      }
      return
    }

    if (activeTab === 'url') {
      if (!urlInput.trim()) {
        setFormError(t.analyze.errors.emptyUrl)
        return
      }
      onRunAnalysis('url', {
        url: urlInput.trim(),
        context: t.analyze.urlContexts[urlContextIdx],
      })
      return
    }

    if (activeTab === 'screenshot') {
      if (!screenshotFile) {
        setFormError(t.analyze.errors.emptyScreenshot)
        return
      }
      onRunAnalysis('screenshot', { file: screenshotFile })
      return
    }

    if (activeTab === 'qr') {
      if (!qrFile) {
        setFormError(t.analyze.errors.emptyQr)
        return
      }
      onRunAnalysis('qr', { file: qrFile, expectingToReceive })
      return
    }

    if (activeTab === 'voice') {
      if (!audioFile) {
        setFormError(t.analyze.errors.emptyVoice)
        return
      }
      onRunAnalysis('voice', { file: audioFile, languageHint: audioLanguageHint })
    }
  }

  const activeSample = SAMPLE_PREVIEWS[activeTab]

  return (
    <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-10 sm:py-14 animate-enter">
      {/* Page header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b hairline">
        <div>
          <h1 className="text-[28px] sm:text-[36px] leading-[1.15] tracking-[-0.02em] font-medium text-[#eef0f5]">
            {t.analyze.title}
          </h1>
          <p className="mt-2 text-[15px] leading-6 text-[#a3a9b8]">{t.analyze.subtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          {lastResult && (
            <Button size="sm" variant="secondary" onClick={onViewLastResult}>
              {t.analyze.viewLastResult}
            </Button>
          )}
          <Badge tone="green">{t.analyze.connectedBadge}</Badge>
        </div>
      </div>

      {/* 5-tab switcher */}
      <div className="mt-6">
        <Tabs
          items={analyzeTabs}
          activeId={activeTab}
          onChange={(nextTab) => {
            setFormError('')
            setActiveTab(nextTab)
          }}
          ariaLabel="Analysis channel tabs"
        />
      </div>

      {/* Main workspace split */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card variant="default" className="lg:col-span-7 p-5 sm:p-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b hairline">
              <div>
                <h2 className="text-[16px] font-medium text-[#eef0f5]">
                  {t.analyze.tabs[activeTab]} {t.analyze.inputSuffix}
                </h2>
                <p className="mt-0.5 text-[13px] text-[#7a8296]">{t.analyze.privacyNote}</p>
              </div>

              <div className="flex items-center gap-2">
                {activeTab !== 'screenshot' && activeTab !== 'qr' && activeTab !== 'voice' && (
                  <Button type="button" size="sm" variant="secondary" onClick={handleLoadSample}>
                    {t.analyze.loadSample}
                  </Button>
                )}
                <Button type="button" size="sm" variant="ghost" onClick={handleResetCurrent}>
                  <RotateCcw size={14} strokeWidth={1.5} aria-hidden="true" />
                  <span>{t.analyze.clear}</span>
                </Button>
              </div>
            </div>

            {activeTab === 'message' && (
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="msg-sender"
                    className="block text-[13px] font-medium text-[#a3a9b8] mb-2"
                  >
                    {t.analyze.msgSenderLabel}
                  </label>
                  <input
                    id="msg-sender"
                    type="text"
                    value={messageSender}
                    onChange={(e) => setMessageSender(e.target.value)}
                    placeholder={t.analyze.msgSenderPlaceholder}
                    className="w-full h-11 rounded-[8px] bg-[#07080d] border hairline px-3.5 text-[14px] text-[#eef0f5] placeholder:text-[#7a8296] focus:outline-none focus:border-[#38bdf8]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="msg-body"
                    className="block text-[13px] font-medium text-[#a3a9b8] mb-2"
                  >
                    {t.analyze.msgBodyLabel}
                  </label>
                  <textarea
                    id="msg-body"
                    rows={7}
                    value={messageBody}
                    onChange={(e) => setMessageBody(e.target.value)}
                    placeholder={t.analyze.msgBodyPlaceholder}
                    className="w-full rounded-[8px] bg-[#07080d] border hairline p-3.5 text-[14px] leading-6 text-[#eef0f5] placeholder:text-[#7a8296] focus:outline-none focus:border-[#38bdf8] resize-y"
                  />
                </div>
              </div>
            )}

            {activeTab === 'email' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="email-sender"
                      className="block text-[13px] font-medium text-[#a3a9b8] mb-2"
                    >
                      {t.analyze.emailSenderLabel}
                    </label>
                    <input
                      id="email-sender"
                      type="text"
                      value={emailSender}
                      onChange={(e) => setEmailSender(e.target.value)}
                      placeholder={t.analyze.emailSenderPlaceholder}
                      className="w-full h-11 rounded-[8px] bg-[#07080d] border hairline px-3.5 text-[14px] font-mono text-[#eef0f5] placeholder:text-[#7a8296] focus:outline-none focus:border-[#38bdf8]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="email-subject"
                      className="block text-[13px] font-medium text-[#a3a9b8] mb-2"
                    >
                      {t.analyze.emailSubjectLabel}
                    </label>
                    <input
                      id="email-subject"
                      type="text"
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                      placeholder={t.analyze.emailSubjectPlaceholder}
                      className="w-full h-11 rounded-[8px] bg-[#07080d] border hairline px-3.5 text-[14px] text-[#eef0f5] placeholder:text-[#7a8296] focus:outline-none focus:border-[#38bdf8]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="email-body"
                    className="block text-[13px] font-medium text-[#a3a9b8] mb-2"
                  >
                    {t.analyze.emailBodyLabel}
                  </label>
                  <textarea
                    id="email-body"
                    rows={7}
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                    placeholder={t.analyze.emailBodyPlaceholder}
                    className="w-full rounded-[8px] bg-[#07080d] border hairline p-3.5 text-[14px] leading-6 text-[#eef0f5] placeholder:text-[#7a8296] focus:outline-none focus:border-[#38bdf8] resize-y"
                  />
                </div>
              </div>
            )}

            {activeTab === 'url' && (
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="url-input"
                    className="block text-[13px] font-medium text-[#a3a9b8] mb-2"
                  >
                    {t.analyze.urlLabel}
                  </label>
                  <input
                    id="url-input"
                    type="text"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder={t.analyze.urlPlaceholder}
                    className="w-full h-11 rounded-[8px] bg-[#07080d] border hairline px-3.5 text-[14px] font-mono text-[#eef0f5] placeholder:text-[#7a8296] focus:outline-none focus:border-[#38bdf8]"
                  />
                </div>

                <div>
                  <span className="block text-[13px] font-medium text-[#a3a9b8] mb-2">
                    {t.analyze.urlContextLabel}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {t.analyze.urlContexts.map((option, idx) => {
                      const selected = urlContextIdx === idx
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setUrlContextIdx(idx)}
                          className={`h-10 px-3.5 rounded-[8px] text-[13px] text-left cursor-pointer border transition-colors duration-150 ${
                            selected
                              ? 'bg-[#1a1e28] text-[#eef0f5] border-[#38bdf8]/50'
                              : 'bg-[#07080d] text-[#a3a9b8] hairline hover:bg-[#1a1e28]/60 hover:text-[#eef0f5]'
                          }`}
                        >
                          {option}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'screenshot' && (
              <div className="space-y-4">
                {!screenshotPreviewUrl ? (
                  <label
                    htmlFor="screenshot-upload"
                    onDragOver={(e) => {
                      e.preventDefault()
                      setDragActive(true)
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={handleDrop}
                    className={`flex flex-col items-center justify-center rounded-[12px] border border-dashed px-6 py-12 text-center cursor-pointer transition-colors duration-150 ${
                      dragActive
                        ? 'border-[#38bdf8] bg-[#38bdf8]/5'
                        : 'border-[#eef0f5]/15 bg-[#07080d] hover:border-[#eef0f5]/25'
                    }`}
                  >
                    <div className="flex h-11 w-11 items-center justify-center rounded-[8px] bg-[#1a1e28] border hairline mb-3">
                      <Upload size={18} strokeWidth={1.5} className="text-[#38bdf8]" aria-hidden="true" />
                    </div>
                    <p className="text-[14px] font-medium text-[#eef0f5]">
                      {t.analyze.dropScreenshot}
                    </p>
                    <p className="mt-1 text-[13px] text-[#7a8296]">{t.analyze.screenshotHint}</p>
                    <input
                      id="screenshot-upload"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => handleFileSelect(e.target.files?.[0])}
                      className="sr-only"
                    />
                  </label>
                ) : (
                  <div className="rounded-[12px] bg-[#07080d] border hairline p-3">
                    <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b hairline">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-[#eef0f5]">
                          {screenshotFile?.name}
                        </p>
                        <p className="font-mono text-[12px] tabular-nums text-[#7a8296]">
                          {Math.round((screenshotFile?.size || 0) / 1024)} KB
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={handleResetCurrent}
                        aria-label="Remove uploaded screenshot"
                      >
                        <X size={16} strokeWidth={1.5} aria-hidden="true" />
                        <span>{t.analyze.remove}</span>
                      </Button>
                    </div>
                    <img
                      src={screenshotPreviewUrl}
                      alt="Uploaded screenshot preview"
                      className="max-h-64 w-full rounded-[8px] object-contain bg-[#11141c]"
                    />
                  </div>
                )}
              </div>
            )}

            {activeTab === 'qr' && (
              <QrScannerInput
                qrFile={qrFile}
                qrPreviewUrl={qrPreviewUrl}
                expectingToReceive={expectingToReceive}
                onChangeExpectingToReceive={setExpectingToReceive}
                onSelectFile={handleQrFileSelect}
                onClearFile={handleClearQrFile}
                onError={setFormError}
                onWebcamDecoded={(decodedPayload) =>
                  onRunAnalysis('qr', {
                    payload: decodedPayload,
                    expectingToReceive,
                  })
                }
              />
            )}

            {activeTab === 'voice' && (
              <VoiceUploadInput
                audioFile={audioFile}
                audioPreviewUrl={audioPreviewUrl}
                languageHint={audioLanguageHint}
                onChangeLanguageHint={setAudioLanguageHint}
                onSelectFile={handleAudioFileSelect}
                onClearFile={handleClearAudioFile}
              />
            )}

            {formError && (
              <div
                role="alert"
                className="flex items-center gap-2.5 rounded-[8px] bg-[#e5484d]/10 border border-[#e5484d]/25 px-3.5 py-2.5 text-[13px] text-[#f87171]"
              >
                <AlertCircle size={16} strokeWidth={1.5} className="shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <span className="text-[12px] font-mono text-[#7a8296]">
                {activeTab === 'screenshot'
                  ? t.analyze.statusScreenshot
                  : activeTab === 'qr'
                    ? t.analyze.statusQr
                    : activeTab === 'voice'
                      ? t.analyze.statusVoice
                      : t.analyze.statusDefault}
              </span>
              <Button type="submit" size="md" variant="primary">
                <ScanSearch size={18} strokeWidth={1.5} aria-hidden="true" />
                <span>{t.analyze.runInspection}</span>
              </Button>
            </div>
          </form>
        </Card>

        {/* Right: Assessment Guidance / Sample Readout */}
        <div className="lg:col-span-5 space-y-4">
          {showSampleReport ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <span className="text-[12px] font-mono text-[#38bdf8]">
                  {t.analyze.samplePreviewLabel}
                </span>
                <button
                  type="button"
                  onClick={() => setShowSampleReport(false)}
                  className="text-[12px] text-[#a3a9b8] hover:text-[#eef0f5] cursor-pointer"
                >
                  {t.analyze.hidePreview}
                </button>
              </div>
              <InspectionPreviewCard {...activeSample} />
            </div>
          ) : (
            <Card variant="default" className="p-6">
              <div className="flex items-center gap-3 pb-4 border-b hairline">
                <div className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-[#1a1e28] border hairline">
                  <ShieldCheck size={18} strokeWidth={1.5} className="text-[#34d399]" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-[15px] font-medium text-[#eef0f5]">{t.analyze.checksTitle}</h2>
                  <p className="text-[13px] text-[#7a8296]">{t.analyze.checksSubtitle}</p>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                {t.analyze.checks.map((item) => (
                  <div key={item.title} className="rounded-[10px] bg-[#07080d] border hairline p-4">
                    <p className="text-[13px] font-medium text-[#eef0f5]">{item.title}</p>
                    <p className="mt-1 text-[13px] leading-5 text-[#7a8296]">{item.body}</p>
                  </div>
                ))}
              </div>

              <div className="mt-5 pt-4 border-t hairline flex items-center justify-between gap-3">
                <span className="text-[12px] text-[#7a8296]">{t.analyze.inspectSampleLayout}</span>
                <Button size="sm" variant="secondary" onClick={() => setShowSampleReport(true)}>
                  {t.analyze.previewReadout}
                </Button>
              </div>
            </Card>
          )}
        </div>
      </div>
    </section>
  )
}
