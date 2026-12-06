const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '')
const REQUEST_TIMEOUT_MS = 20000

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'API_ERROR' } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

function extractErrorMessage(payload, status) {
  if (payload?.detail) {
    if (typeof payload.detail === 'string') {
      return payload.detail
    }
    if (Array.isArray(payload.detail) && payload.detail.length > 0) {
      return payload.detail.map((item) => item?.msg || 'Invalid input').join('. ')
    }
  }
  if (status === 404) {
    return 'This analysis endpoint is not available yet on the backend.'
  }
  if (status >= 500) {
    return 'The analysis server encountered an internal error. Please try again.'
  }
  return `Request failed with status ${status}.`
}

async function requestWithTimeout(path, fetchOptions, timeoutMs, timeoutMessage) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...fetchOptions,
      signal: controller.signal,
    })

    const contentType = response.headers.get('content-type') || ''
    const payload = contentType.includes('application/json')
      ? await response.json().catch(() => null)
      : null

    if (!response.ok) {
      throw new ApiError(extractErrorMessage(payload, response.status), {
        status: response.status,
        code: `HTTP_${response.status}`,
      })
    }

    return payload
  } catch (err) {
    if (err instanceof ApiError) {
      throw err
    }
    if (err?.name === 'AbortError') {
      throw new ApiError(timeoutMessage, { code: 'TIMEOUT' })
    }
    throw new ApiError(
      `Could not reach the AI Scam Shield backend at ${API_BASE_URL}. Make sure FastAPI is running on port 8000.`,
      { code: 'NETWORK_ERROR' },
    )
  } finally {
    clearTimeout(timer)
  }
}

async function postJson(path, body) {
  return requestWithTimeout(
    path,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
    REQUEST_TIMEOUT_MS,
    'Analysis timed out waiting for the server. Check that the backend is running and try again.',
  )
}

export async function fetchKnowledgeBase(language = 'en') {
  const response = await fetch(
    `${API_BASE_URL}/api/analyze/knowledge-base?language=${encodeURIComponent(language)}`,
  )
  if (!response.ok) {
    throw new ApiError('Failed to load scam knowledge base', { status: response.status })
  }
  return response.json()
}

export async function analyzeMessage({ message, sender, language = 'en' }) {
  return postJson('/api/analyze/message', {
    message,
    sender: sender?.trim() ? sender.trim() : null,
    language,
  })
}

export async function analyzeEmail({ raw_email, sender, reply_to, subject, body, language = 'en' }) {
  return postJson('/api/analyze/email', {
    raw_email: raw_email?.trim() ? raw_email.trim() : null,
    sender: sender?.trim() ? sender.trim() : null,
    reply_to: reply_to?.trim() ? reply_to.trim() : null,
    subject: subject?.trim() ? subject.trim() : null,
    body: body?.trim() ? body.trim() : null,
    language,
  })
}

export async function analyzeUrl({ url, language = 'en' }) {
  return postJson('/api/analyze/url', { url, language })
}

export async function analyzeQrPayload({ payload, expectingToReceive = false, language = 'en' }) {
  return postJson('/api/analyze/qr/payload', {
    payload,
    expecting_to_receive: Boolean(expectingToReceive),
    language,
  })
}

export async function analyzeQrImage({ file, expectingToReceive = false, language = 'en' }) {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('expecting_to_receive', String(Boolean(expectingToReceive)))
  formData.append('language', language)
  return requestWithTimeout('/api/analyze/qr', { method: 'POST', body: formData }, REQUEST_TIMEOUT_MS, 'QR image scan timed out.')
}

export async function analyzeScreenshot({ file, language = 'en' }) {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('language', language)
  return requestWithTimeout('/api/analyze/image', { method: 'POST', body: formData }, REQUEST_TIMEOUT_MS, 'Screenshot upload timed out.')
}

export async function analyzeVoice({ file, languageHint = 'auto', language = 'en' }) {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('language_hint', languageHint)
  formData.append('language', language)
  return requestWithTimeout('/api/analyze/voice', { method: 'POST', body: formData }, 35000, 'Audio transcription timed out.')
}

export async function fetchCommunityReports(limit = 30) {
  return requestWithTimeout(
    `/api/reports?limit=${encodeURIComponent(limit)}`,
    { method: 'GET' },
    REQUEST_TIMEOUT_MS,
    'Timed out loading the community blocklist.',
  )
}

export async function submitScamReport({ scamType, domain }) {
  return postJson('/api/reports', {
    scam_type: scamType,
    domain,
  })
}
