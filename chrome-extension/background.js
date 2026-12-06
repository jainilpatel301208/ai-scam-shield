const MENU_ID = 'check-with-ai-scam-shield'
const DEFAULT_API_BASE_URL = 'http://localhost:8000'
const STORAGE_KEYS = {
  LATEST_SCAN: 'latestScan',
  SETTINGS: 'shieldSettings',
}

async function getSettings() {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.SETTINGS)
  const current = stored[STORAGE_KEYS.SETTINGS] || {}
  return {
    apiBaseUrl: (current.apiBaseUrl || DEFAULT_API_BASE_URL).replace(/\/$/, ''),
    language: current.language === 'hi' ? 'hi' : 'en',
  }
}

function looksLikeSingleUrl(text) {
  const trimmed = (text || '').trim()
  if (!trimmed || /\s/.test(trimmed)) return false
  if (/^https?:\/\/\S+$/i.test(trimmed)) return true
  return /^(?:[a-z0-9-]+\.)+[a-z]{2,24}(?:\/\S*)?$/i.test(trimmed)
}

function badgeColorForRisk(riskLevel) {
  if (riskLevel === 'Safe') return '#16a34a'
  if (riskLevel === 'Suspicious') return '#d97706'
  return '#dc2626'
}

async function openResultPopup() {
  if (typeof chrome.action?.openPopup === 'function') {
    try {
      await chrome.action.openPopup()
      return
    } catch {
      // Fallback below when Chrome version or window focus disallows programmatic action popup
    }
  }
  await chrome.windows.create({
    url: chrome.runtime.getURL('popup.html?window=1'),
    type: 'popup',
    width: 420,
    height: 610,
  })
}

async function runAnalysis({ channel, content, sourceUrl = '' }) {
  const settings = await getSettings()
  const resolvedChannel =
    channel || (looksLikeSingleUrl(content) ? 'url' : 'message')
  const trimmedContent = (content || '').trim()

  if (!trimmedContent) {
    throw new Error('Select text or right-click a link before running AI Scam Shield.')
  }

  await chrome.action.setBadgeText({ text: '...' })
  await chrome.action.setBadgeBackgroundColor({ color: '#0284c7' })

  await chrome.storage.local.set({
    [STORAGE_KEYS.LATEST_SCAN]: {
      status: 'loading',
      channel: resolvedChannel,
      content: trimmedContent,
      sourceUrl,
      language: settings.language,
      updatedAt: Date.now(),
    },
  })

  const endpoint =
    resolvedChannel === 'url' ? '/api/analyze/url' : '/api/analyze/message'
  const body =
    resolvedChannel === 'url'
      ? { url: trimmedContent, language: settings.language }
      : { message: trimmedContent, sender: sourceUrl || null, language: settings.language }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 18000)

  try {
    const response = await fetch(`${settings.apiBaseUrl}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    })

    const payload = await response.json().catch(() => null)
    if (!response.ok || !payload) {
      const detail =
        typeof payload?.detail === 'string'
          ? payload.detail
          : `Request failed (${response.status})`
      throw new Error(detail)
    }

    const score = Number(payload.final_risk_score ?? 0)
    await chrome.action.setBadgeText({ text: String(score) })
    await chrome.action.setBadgeBackgroundColor({
      color: badgeColorForRisk(payload.risk_level),
    })

    const scanState = {
      status: 'done',
      channel: resolvedChannel,
      content: trimmedContent,
      sourceUrl,
      language: settings.language,
      result: payload,
      updatedAt: Date.now(),
    }
    await chrome.storage.local.set({ [STORAGE_KEYS.LATEST_SCAN]: scanState })
    return scanState
  } catch (err) {
    const message =
      err?.name === 'AbortError'
        ? 'Backend request timed out. Make sure FastAPI is running on port 8000.'
        : err?.message || 'Unable to reach AI Scam Shield backend API.'

    await chrome.action.setBadgeText({ text: 'ERR' })
    await chrome.action.setBadgeBackgroundColor({ color: '#dc2626' })

    const errorState = {
      status: 'error',
      channel: resolvedChannel,
      content: trimmedContent,
      sourceUrl,
      language: settings.language,
      error: message,
      updatedAt: Date.now(),
    }
    await chrome.storage.local.set({ [STORAGE_KEYS.LATEST_SCAN]: errorState })
    throw err
  } finally {
    clearTimeout(timeout)
  }
}

function registerContextMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: 'Check with AI Scam Shield',
      contexts: ['selection', 'link'],
    })
  })
}

chrome.runtime.onInstalled.addListener(() => {
  registerContextMenu()
})

chrome.runtime.onStartup.addListener(() => {
  registerContextMenu()
})

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_ID) return

  const isLink = Boolean(info.linkUrl)
  const rawContent = isLink ? info.linkUrl : info.selectionText || ''
  const channel = isLink ? 'url' : looksLikeSingleUrl(rawContent) ? 'url' : 'message'

  // Open popup within the context-menu user gesture, then run API check in the background
  const popupPromise = openResultPopup()
  const scanPromise = runAnalysis({
    channel,
    content: rawContent,
    sourceUrl: tab?.url || '',
  }).catch(() => null)

  await Promise.all([popupPromise, scanPromise])
})

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === 'RUN_MANUAL_SCAN') {
    runAnalysis({
      channel: msg.channel,
      content: msg.content,
      sourceUrl: msg.sourceUrl || '',
    })
      .then((state) => sendResponse({ ok: true, state }))
      .catch((err) => sendResponse({ ok: false, error: err?.message || 'Scan failed' }))
    return true
  }
  return false
})
