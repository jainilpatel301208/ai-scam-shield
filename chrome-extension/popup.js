const STORAGE_KEYS = {
  LATEST_SCAN: 'latestScan',
  SETTINGS: 'shieldSettings',
}

const CIRCUMFERENCE = 2 * Math.PI * 35

const COPY = {
  en: {
    scanTab: 'Scan current tab URL',
    loading: 'Checking with AI Scam Shield...',
    flagsHeading: 'Red flags',
    adviceHeading: 'What to do',
    manualLabel: 'Quick message or URL check',
    manualPlaceholder: 'Paste a suspicious SMS, WhatsApp text, or URL...',
    manualBtn: 'Check with AI Scam Shield',
    reportBtn: 'Report domain',
    reportedNote: 'Domain submitted to community blocklist.',
    openWeb: 'Open web shield',
    riskLabels: { Safe: 'Safe', Suspicious: 'Suspicious', Dangerous: 'Dangerous' },
  },
  hi: {
    scanTab: 'मौजूदा टैब का लिंक जांचें',
    loading: 'AI Scam Shield से जांच हो रही है...',
    flagsHeading: 'चेतावनी संकेत',
    adviceHeading: 'क्या करें',
    manualLabel: 'संदेश या लिंक तुरंत जांचें',
    manualPlaceholder: 'संदिग्ध SMS, WhatsApp संदेश या वेबसाइट लिंक पेस्ट करें...',
    manualBtn: 'AI Scam Shield से जांचें',
    reportBtn: 'डोमेन रिपोर्ट करें',
    reportedNote: 'डोमेन कम्युनिटी ब्लॉकलिस्ट में जुड़ गया।',
    openWeb: 'वेब डैशबोर्ड खोलें',
    riskLabels: { Safe: 'सुरक्षित', Suspicious: 'संदिग्ध', Dangerous: 'खतरनाक' },
  },
}

const els = {
  langEn: document.getElementById('lang-en'),
  langHi: document.getElementById('lang-hi'),
  scanTabBtn: document.getElementById('scan-tab-btn'),
  loadingCard: document.getElementById('loading-card'),
  loadingTitle: document.getElementById('loading-title'),
  loadingPreview: document.getElementById('loading-preview'),
  errorCard: document.getElementById('error-card'),
  errorMessage: document.getElementById('error-message'),
  retryBtn: document.getElementById('retry-btn'),
  emptyCard: document.getElementById('empty-card'),
  resultCard: document.getElementById('result-card'),
  meterArc: document.getElementById('meter-arc'),
  scoreValue: document.getElementById('score-value'),
  riskBadge: document.getElementById('risk-badge'),
  scamTypeBadge: document.getElementById('scam-type-badge'),
  inspectedSnippet: document.getElementById('inspected-snippet'),
  explanationText: document.getElementById('explanation-text'),
  flagsBlock: document.getElementById('flags-block'),
  flagsHeading: document.getElementById('flags-heading'),
  flagsList: document.getElementById('flags-list'),
  adviceBlock: document.getElementById('advice-block'),
  adviceHeading: document.getElementById('advice-heading'),
  adviceList: document.getElementById('advice-list'),
  reportDomainBtn: document.getElementById('report-domain-btn'),
  openDashboardLink: document.getElementById('open-dashboard-link'),
  reportStatus: document.getElementById('report-status'),
  manualForm: document.getElementById('manual-form'),
  manualLabel: document.getElementById('manual-label'),
  manualInput: document.getElementById('manual-input'),
  manualSubmitBtn: document.getElementById('manual-submit-btn'),
  apiUrlInput: document.getElementById('api-url-input'),
  saveApiBtn: document.getElementById('save-api-btn'),
}

let currentSettings = { apiBaseUrl: 'http://localhost:8000', language: 'en' }
let currentScan = null

function hideAllStates() {
  els.loadingCard.classList.add('hidden')
  els.errorCard.classList.add('hidden')
  els.emptyCard.classList.add('hidden')
  els.resultCard.classList.add('hidden')
}

function applyLanguageCopy() {
  const copy = COPY[currentSettings.language] || COPY.en
  els.langEn.classList.toggle('active', currentSettings.language === 'en')
  els.langHi.classList.toggle('active', currentSettings.language === 'hi')
  els.scanTabBtn.textContent = copy.scanTab
  els.loadingTitle.textContent = copy.loading
  els.flagsHeading.textContent = copy.flagsHeading
  els.adviceHeading.textContent = copy.adviceHeading
  els.manualLabel.textContent = copy.manualLabel
  els.manualInput.placeholder = copy.manualPlaceholder
  els.manualSubmitBtn.textContent = copy.manualBtn
  els.reportDomainBtn.textContent = copy.reportBtn
  els.openDashboardLink.textContent = copy.openWeb
}

function renderList(listEl, items) {
  listEl.innerHTML = ''
  items.forEach((text) => {
    const li = document.createElement('li')
    li.textContent = text
    listEl.appendChild(li)
  })
}

function renderScanState(scan) {
  currentScan = scan || null
  const copy = COPY[currentSettings.language] || COPY.en
  hideAllStates()
  els.reportStatus.classList.add('hidden')

  if (!scan) {
    els.emptyCard.classList.remove('hidden')
    return
  }

  if (scan.status === 'loading') {
    els.loadingPreview.textContent = (scan.content || '').slice(0, 120)
    els.loadingCard.classList.remove('hidden')
    return
  }

  if (scan.status === 'error') {
    els.errorMessage.textContent = scan.error || 'Analysis failed.'
    els.errorCard.classList.remove('hidden')
    return
  }

  const res = scan.result
  if (!res) {
    els.emptyCard.classList.remove('hidden')
    return
  }

  const score = Math.max(0, Math.min(100, Number(res.final_risk_score ?? 0)))
  const offset = CIRCUMFERENCE - (score / 100) * CIRCUMFERENCE
  const color =
    res.risk_level === 'Safe'
      ? '#34d399'
      : res.risk_level === 'Suspicious'
        ? '#f59e0b'
        : '#e5484d'

  els.meterArc.style.strokeDashoffset = String(offset)
  els.meterArc.style.stroke = color
  els.scoreValue.textContent = String(score)

  els.riskBadge.className = `badge ${
    res.risk_level === 'Safe'
      ? 'badge-green'
      : res.risk_level === 'Suspicious'
        ? 'badge-warn'
        : 'badge-danger'
  }`
  els.riskBadge.textContent = copy.riskLabels[res.risk_level] || res.risk_level
  els.scamTypeBadge.textContent = res.scam_type || 'unknown'
  els.inspectedSnippet.textContent = scan.content || res.details?.url || ''
  els.explanationText.textContent = res.explanation || ''

  const flagItems = (res.red_flags || [])
    .slice(0, 3)
    .map((f) => `${f.snippet}: ${f.reason}`)
  if (flagItems.length > 0) {
    renderList(els.flagsList, flagItems)
    els.flagsBlock.classList.remove('hidden')
  } else {
    els.flagsBlock.classList.add('hidden')
  }

  const adviceItems = (res.recommended_actions || []).slice(0, 2)
  if (adviceItems.length > 0) {
    renderList(els.adviceList, adviceItems)
    els.adviceBlock.classList.remove('hidden')
  } else {
    els.adviceBlock.classList.add('hidden')
  }

  const reportableHost =
    res.details?.hostname ||
    res.details?.url ||
    (scan.channel === 'url' ? scan.content : '')
  if (reportableHost && res.risk_level !== 'Safe') {
    els.reportDomainBtn.dataset.domain = reportableHost
    els.reportDomainBtn.dataset.scamType = res.scam_type || 'phishing'
    els.reportDomainBtn.classList.remove('hidden')
  } else {
    els.reportDomainBtn.classList.add('hidden')
  }

  els.resultCard.classList.remove('hidden')
}

async function saveSettings(next) {
  currentSettings = { ...currentSettings, ...next }
  await chrome.storage.local.set({ [STORAGE_KEYS.SETTINGS]: currentSettings })
  applyLanguageCopy()
}

async function triggerScan(channel, content, sourceUrl = '') {
  chrome.runtime.sendMessage({
    type: 'RUN_MANUAL_SCAN',
    channel,
    content,
    sourceUrl,
  })
}

async function init() {
  const data = await chrome.storage.local.get([
    STORAGE_KEYS.SETTINGS,
    STORAGE_KEYS.LATEST_SCAN,
  ])
  if (data[STORAGE_KEYS.SETTINGS]) {
    currentSettings = { ...currentSettings, ...data[STORAGE_KEYS.SETTINGS] }
  }
  els.apiUrlInput.value = currentSettings.apiBaseUrl || 'http://localhost:8000'
  applyLanguageCopy()
  renderScanState(data[STORAGE_KEYS.LATEST_SCAN])
}

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local') return
  if (changes[STORAGE_KEYS.LATEST_SCAN]) {
    renderScanState(changes[STORAGE_KEYS.LATEST_SCAN].newValue)
  }
})

els.langEn.addEventListener('click', () => saveSettings({ language: 'en' }))
els.langHi.addEventListener('click', () => saveSettings({ language: 'hi' }))

els.saveApiBtn.addEventListener('click', async () => {
  const raw = els.apiUrlInput.value.trim().replace(/\/$/, '')
  if (!raw) return
  await saveSettings({ apiBaseUrl: raw })
  els.saveApiBtn.textContent = 'Saved'
  setTimeout(() => {
    els.saveApiBtn.textContent = 'Save'
  }, 1500)
})

els.scanTabBtn.addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (tab?.url && /^https?:\/\//i.test(tab.url)) {
    triggerScan('url', tab.url, tab.url)
  }
})

els.retryBtn.addEventListener('click', () => {
  if (currentScan?.content) {
    triggerScan(currentScan.channel, currentScan.content, currentScan.sourceUrl || '')
  }
})

els.manualForm.addEventListener('submit', (e) => {
  e.preventDefault()
  const value = els.manualInput.value.trim()
  if (!value) return
  triggerScan(null, value)
})

els.reportDomainBtn.addEventListener('click', async () => {
  const domain = els.reportDomainBtn.dataset.domain
  const scamType = els.reportDomainBtn.dataset.scamType || 'phishing'
  if (!domain) return
  try {
    const resp = await fetch(`${currentSettings.apiBaseUrl}/api/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scam_type: scamType, domain }),
    })
    if (resp.ok) {
      const copy = COPY[currentSettings.language] || COPY.en
      els.reportStatus.textContent = copy.reportedNote
      els.reportStatus.classList.remove('hidden')
    }
  } catch {
    // Keep popup quiet on transient network error
  }
})

init()
