import { useEffect, useState } from 'react'
import { Check, Copy, Lock, Mail, MessageCircle, RotateCcw, Users } from 'lucide-react'
import { Card } from './ui/Card'
import { Badge } from './ui/Badge'
import { Button } from './ui/Button'
import { buildFamilyWarningText } from '../utils/guidanceCatalog'
import { useLanguage } from '../i18n/LanguageContext'

const FAMILY_CONTACT_STORAGE_KEY = 'ai_scam_shield_family_contact_v1'

function loadSavedContact() {
  try {
    const raw = localStorage.getItem(FAMILY_CONTACT_STORAGE_KEY)
    if (!raw) return { name: '', phone: '', email: '', remember: false }
    const parsed = JSON.parse(raw)
    return {
      name: parsed?.name || '',
      phone: parsed?.phone || '',
      email: parsed?.email || '',
      remember: true,
    }
  } catch {
    return { name: '', phone: '', email: '', remember: false }
  }
}

function normalizeWhatsappDigits(rawPhone) {
  const trimmed = rawPhone.trim()
  if (!trimmed) return { digits: '', valid: true }
  const digits = trimmed.replace(/\D/g, '')
  if (digits.length < 7 || digits.length > 15) {
    return { digits: '', valid: false }
  }
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return { digits: `91${digits}`, valid: true }
  }
  return { digits, valid: true }
}

async function copyToClipboard(text) {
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

export function FamilyProtectionCard({ result }) {
  const { lang, t } = useLanguage()
  const initialContact = loadSavedContact()

  const [contactName, setContactName] = useState(initialContact.name)
  const [phone, setPhone] = useState(initialContact.phone)
  const [email, setEmail] = useState(initialContact.email)
  const [rememberContact, setRememberContact] = useState(initialContact.remember)

  const [customMessage, setCustomMessage] = useState(() =>
    buildFamilyWarningText(result, lang, initialContact.name),
  )
  const [isEdited, setIsEdited] = useState(false)
  const [statusNote, setStatusNote] = useState(null)
  const [errorNote, setErrorNote] = useState(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!isEdited) {
      setCustomMessage(buildFamilyWarningText(result, lang, contactName))
    }
  }, [result, lang, contactName, isEdited])

  useEffect(() => {
    try {
      if (rememberContact) {
        localStorage.setItem(
          FAMILY_CONTACT_STORAGE_KEY,
          JSON.stringify({
            name: contactName.trim(),
            phone: phone.trim(),
            email: email.trim(),
          }),
        )
      } else {
        localStorage.removeItem(FAMILY_CONTACT_STORAGE_KEY)
      }
    } catch {
      // Ignore storage errors cleanly
    }
  }, [rememberContact, contactName, phone, email])

  const handleResetTemplate = () => {
    setIsEdited(false)
    setCustomMessage(buildFamilyWarningText(result, lang, contactName))
    setErrorNote(null)
  }

  const handleClearSaved = () => {
    setContactName('')
    setPhone('')
    setEmail('')
    setRememberContact(false)
    setErrorNote(null)
    setStatusNote(null)
    try {
      localStorage.removeItem(FAMILY_CONTACT_STORAGE_KEY)
    } catch {
      // Ignore cleanly
    }
  }

  const handleSendWhatsApp = () => {
    setErrorNote(null)
    setStatusNote(null)
    const { digits, valid } = normalizeWhatsappDigits(phone)
    if (!valid) {
      setErrorNote(t.familyProtection.invalidPhone)
      return
    }
    const encoded = encodeURIComponent(customMessage)
    const waUrl = digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`
    window.open(waUrl, '_blank', 'noopener,noreferrer')
    setStatusNote(t.familyProtection.openedWhatsapp)
  }

  const handleSendEmail = () => {
    setErrorNote(null)
    setStatusNote(null)
    const trimmedEmail = email.trim()
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorNote(t.familyProtection.missingEmail)
      return
    }
    const scamLabel = t.scamTypes[result?.scam_type] || result?.scam_type || 'Scam Alert'
    const score = result?.final_risk_score ?? 0
    const subject =
      lang === 'hi'
        ? `सावधान चेतावनी: ${scamLabel} (स्कोर ${score}/100) — AI Scam Shield`
        : `Scam Warning: ${scamLabel} (Risk ${score}/100) — AI Scam Shield`
    const mailtoUrl = `mailto:${encodeURIComponent(trimmedEmail)}?subject=${encodeURIComponent(
      subject,
    )}&body=${encodeURIComponent(customMessage)}`
    window.location.href = mailtoUrl
    setStatusNote(t.familyProtection.openedEmail)
  }

  const handleCopy = async () => {
    setErrorNote(null)
    try {
      await copyToClipboard(customMessage)
      setCopied(true)
      setTimeout(() => setCopied(false), 2400)
    } catch {
      setCopied(false)
    }
  }

  return (
    <Card variant="default" className="p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b hairline">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#1a1e28] border hairline">
            <Users size={17} strokeWidth={1.5} className="text-[#38bdf8]" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-[18px] font-medium text-[#eef0f5]">{t.familyProtection.title}</h2>
            <p className="text-[13px] text-[#7a8296]">{t.familyProtection.subtitle}</p>
          </div>
        </div>

        <Badge tone="green">
          <Lock size={12} strokeWidth={1.5} aria-hidden="true" />
          <span>{t.familyProtection.localOnlyBadge}</span>
        </Badge>
      </div>

      {/* Contact inputs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="family-name" className="block text-[12px] font-medium text-[#a3a9b8]">
            {t.familyProtection.nameLabel}
          </label>
          <input
            id="family-name"
            type="text"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder={t.familyProtection.namePlaceholder}
            className="w-full h-10 rounded-[8px] bg-[#07080d] border hairline px-3 text-[13px] text-[#eef0f5] placeholder:text-[#7a8296] focus:outline-none focus:border-[#38bdf8]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="family-phone" className="block text-[12px] font-medium text-[#a3a9b8]">
            {t.familyProtection.phoneLabel}
          </label>
          <input
            id="family-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={t.familyProtection.phonePlaceholder}
            className="w-full h-10 rounded-[8px] bg-[#07080d] border hairline px-3 font-mono text-[13px] text-[#eef0f5] placeholder:text-[#7a8296] focus:outline-none focus:border-[#38bdf8]"
          />
          <p className="text-[11px] text-[#7a8296]">{t.familyProtection.phoneHint}</p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="family-email" className="block text-[12px] font-medium text-[#a3a9b8]">
            {t.familyProtection.emailLabel}
          </label>
          <input
            id="family-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t.familyProtection.emailPlaceholder}
            className="w-full h-10 rounded-[8px] bg-[#07080d] border hairline px-3 font-mono text-[13px] text-[#eef0f5] placeholder:text-[#7a8296] focus:outline-none focus:border-[#38bdf8]"
          />
        </div>
      </div>

      {/* Browser persistence toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-[12px]">
        <label className="inline-flex items-center gap-2 text-[#a3a9b8] cursor-pointer">
          <input
            type="checkbox"
            checked={rememberContact}
            onChange={(e) => setRememberContact(e.target.checked)}
            className="h-4 w-4 rounded border hairline bg-[#07080d] accent-[#38bdf8]"
          />
          <span>{t.familyProtection.rememberLabel}</span>
        </label>

        {(contactName || phone || email) && (
          <button
            type="button"
            onClick={handleClearSaved}
            className="text-[#7a8296] hover:text-[#eef0f5] cursor-pointer underline underline-offset-4"
          >
            {t.familyProtection.clearContact}
          </button>
        )}
      </div>

      {/* Pre-written warning preview */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="family-warning-text" className="text-[12px] font-medium text-[#a3a9b8]">
            {t.familyProtection.previewLabel}
          </label>
          {isEdited && (
            <button
              type="button"
              onClick={handleResetTemplate}
              className="inline-flex items-center gap-1 text-[12px] text-[#38bdf8] hover:underline cursor-pointer"
            >
              <RotateCcw size={12} strokeWidth={1.5} aria-hidden="true" />
              <span>{t.familyProtection.resetTemplate}</span>
            </button>
          )}
        </div>

        <textarea
          id="family-warning-text"
          rows={6}
          value={customMessage}
          onChange={(e) => {
            setIsEdited(true)
            setCustomMessage(e.target.value)
          }}
          className="w-full rounded-[10px] bg-[#07080d] border hairline p-3.5 text-[13px] leading-5 text-[#eef0f5] focus:outline-none focus:border-[#38bdf8]"
        />
      </div>

      {errorNote && (
        <p className="text-[12px] text-[#fca5a5]" role="alert">
          {errorNote}
        </p>
      )}
      {statusNote && !errorNote && (
        <p className="text-[12px] text-[#34d399]" role="status">
          {statusNote}
        </p>
      )}

      {/* Share buttons */}
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Button type="button" size="md" variant="primary" onClick={handleSendWhatsApp}>
          <MessageCircle size={15} strokeWidth={1.5} aria-hidden="true" />
          <span>{t.familyProtection.sendWhatsapp}</span>
        </Button>

        <Button type="button" size="md" variant="secondary" onClick={handleSendEmail}>
          <Mail size={15} strokeWidth={1.5} className="text-[#38bdf8]" aria-hidden="true" />
          <span>{t.familyProtection.sendEmail}</span>
        </Button>

        <Button type="button" size="md" variant="secondary" onClick={handleCopy}>
          {copied ? (
            <>
              <Check size={15} strokeWidth={1.5} className="text-[#34d399]" aria-hidden="true" />
              <span className="text-[#34d399]">{t.familyProtection.copiedToast}</span>
            </>
          ) : (
            <>
              <Copy size={15} strokeWidth={1.5} className="text-[#a3a9b8]" aria-hidden="true" />
              <span>{t.familyProtection.copyMessage}</span>
            </>
          )}
        </Button>
      </div>
    </Card>
  )
}
