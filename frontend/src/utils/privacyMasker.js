const OTP_AFTER_LABEL_RE =
  /\b(otp|one[- ]time[- ]pass(?:word|code)|atm\s*pin|upi\s*pin|m-?pin|pin|cvv|cvc|passcode|verification\s*code|security\s*code)(\s*(?:is|:|=|-)?\s*)(\d{3,8})\b/gi

const OTP_BEFORE_LABEL_RE =
  /\b(\d{4,8})(\s+(?:is\s+your|is\s+the)\s+(?:otp|pin|passcode|verification\s*code|security\s*code))\b/gi

const HINDI_OTP_RE = /(ओटीपी|पिन|सीवीवी)(\s*[:=-]?\s*)(\d{3,8})/g

// 13 to 19 digit card numbers separated by spaces, hyphens, or contiguous
const CARD_NUMBER_RE = /\b(?:\d[ -]*?){13,19}\b/g

// 12-digit Aadhaar format (4-4-4)
const AADHAAR_RE = /\b\d{4}[ -]\d{4}[ -]\d{4}\b/g

// Phone numbers: +91 98200 11223, +1 (844) 555-0192, or Indian 10-digit mobile numbers
const INTL_OR_FORMATTED_PHONE_RE =
  /(?<!\d)(\+\d{1,3}[\s.-]?(?:\(\d{2,5}\)|\d{2,5})[\s.-]?\d{3,5}[\s.-]?\d{3,5})(?!\d)/g

const INDIAN_MOBILE_RE = /(?<!\d)([6-9]\d{4}[\s-]?\d{5})(?!\d)/g

function maskCardDigits(match) {
  const digits = match.replace(/\D/g, '')
  if (digits.length < 13 || digits.length > 19) return match
  const last4 = digits.slice(-4)
  return `•••• •••• •••• ${last4}`
}

function maskPhoneNumber(raw) {
  const digits = raw.replace(/\D/g, '')
  if (digits.length < 7) return raw
  const last2 = digits.slice(-2)
  const prefixMatch = raw.match(/^\+\d{1,3}/)
  if (prefixMatch) {
    return `${prefixMatch[0]} ••••••••${last2}`
  }
  return `••••••••${last2}`
}

export function maskSensitiveText(input) {
  if (typeof input !== 'string' || !input) return input

  let masked = input

  // 1. Mask OTP / PIN / CVV numbers first
  masked = masked.replace(
    OTP_AFTER_LABEL_RE,
    (_, label, sep) => `${label}${sep}[REDACTED]`,
  )
  masked = masked.replace(
    OTP_BEFORE_LABEL_RE,
    (_, _digits, suffix) => `[REDACTED]${suffix}`,
  )
  masked = masked.replace(
    HINDI_OTP_RE,
    (_, label, sep) => `${label}${sep}[REDACTED]`,
  )

  // 2. Mask payment card numbers (preserving last 4 digits)
  masked = masked.replace(CARD_NUMBER_RE, maskCardDigits)

  // 3. Mask Aadhaar 12-digit patterns
  masked = masked.replace(AADHAAR_RE, (match) => `•••• •••• ${match.slice(-4)}`)

  // 4. Mask formatted international / US / Indian phone numbers
  masked = masked.replace(INTL_OR_FORMATTED_PHONE_RE, maskPhoneNumber)
  masked = masked.replace(INDIAN_MOBILE_RE, maskPhoneNumber)

  return masked
}

export function sanitizeValueForStorage(value) {
  if (typeof value === 'string') {
    return maskSensitiveText(value)
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeValueForStorage)
  }
  if (value && typeof value === 'object') {
    const out = {}
    for (const [k, v] of Object.entries(value)) {
      out[k] = sanitizeValueForStorage(v)
    }
    return out
  }
  return value
}
