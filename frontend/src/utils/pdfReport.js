import { jsPDF } from 'jspdf'
import { getTailoredGuidance } from './guidanceCatalog'
import { maskSensitiveText } from './privacyMasker'

const PAGE_W = 1240
const PAGE_H = 1754
const MARGIN_X = 88
const CONTENT_W = PAGE_W - MARGIN_X * 2
const TOP_Y = 88
const BOTTOM_Y = PAGE_H - 96

function createPageCanvas() {
  const canvas = document.createElement('canvas')
  canvas.width = PAGE_W
  canvas.height = PAGE_H
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#0b0d14'
  ctx.fillRect(0, 0, PAGE_W, PAGE_H)
  return { canvas, ctx }
}

function wrapText(ctx, text, maxWidth) {
  if (!text) return []
  const words = String(text).split(/\s+/)
  const lines = []
  let current = ''

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
    } else {
      if (current) lines.push(current)
      // Handle very long unbroken URLs/tokens cleanly
      if (ctx.measureText(word).width > maxWidth) {
        let chunk = ''
        for (const ch of word) {
          if (ctx.measureText(chunk + ch).width <= maxWidth) {
            chunk += ch
          } else {
            if (chunk) lines.push(chunk)
            chunk = ch
          }
        }
        current = chunk
      } else {
        current = word
      }
    }
  }
  if (current) lines.push(current)
  return lines
}

function getRiskAccent(riskLevel) {
  if (riskLevel === 'Safe') return { color: '#34d399', bg: 'rgba(52, 211, 153, 0.14)' }
  if (riskLevel === 'Suspicious') return { color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.14)' }
  return { color: '#f87171', bg: 'rgba(229, 72, 77, 0.16)' }
}

export function downloadReportAsPdf(result, { lang = 'en', scanId = '' } = {}) {
  if (!result) return

  const isHi = lang === 'hi'
  const pages = []
  let current = createPageCanvas()
  pages.push(current)
  let y = TOP_Y

  const ensureSpace = (neededHeight) => {
    if (y + neededHeight <= BOTTOM_Y) return
    current = createPageCanvas()
    pages.push(current)
    y = TOP_Y
  }

  const drawTextLines = (lines, x, font, color, lineHeight) => {
    const { ctx } = current
    ctx.font = font
    ctx.fillStyle = color
    for (const line of lines) {
      ensureSpace(lineHeight)
      current.ctx.font = font
      current.ctx.fillStyle = color
      current.ctx.fillText(line, x, y)
      y += lineHeight
    }
  }

  const drawDivider = () => {
    ensureSpace(28)
    const { ctx } = current
    ctx.strokeStyle = 'rgba(238, 240, 245, 0.12)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(MARGIN_X, y)
    ctx.lineTo(PAGE_W - MARGIN_X, y)
    ctx.stroke()
    y += 28
  }

  const { ctx } = current

  // 1. Header
  ctx.font = '600 32px Inter, -apple-system, sans-serif'
  ctx.fillStyle = '#eef0f5'
  ctx.fillText('AI Scam Shield', MARGIN_X, y)

  ctx.font = '400 20px "JetBrains Mono", monospace'
  ctx.fillStyle = '#38bdf8'
  const dateText = new Date().toLocaleString()
  const rightMeta = scanId ? `${scanId} · ${dateText}` : dateText
  const metaW = ctx.measureText(rightMeta).width
  ctx.fillText(rightMeta, PAGE_W - MARGIN_X - metaW, y)
  y += 34

  ctx.font = '400 20px Inter, -apple-system, sans-serif'
  ctx.fillStyle = '#a3a9b8'
  ctx.fillText(
    isHi
      ? 'पहचानें। समझाएं। रोकें। — सुरक्षा मूल्यांकन रिपोर्ट'
      : 'Detect. Explain. Prevent. — Security Assessment Report',
    MARGIN_X,
    y,
  )
  y += 34
  drawDivider()

  // 2. Verdict Card
  const accent = getRiskAccent(result.risk_level)
  const scoreText = `${result.final_risk_score}/100`
  const verdictLine = isHi
    ? `निर्णय: ${result.risk_level} | प्रकार: ${result.scam_type} | विश्वास: ${result.confidence}%`
    : `Verdict: ${result.risk_level}  |  Category: ${result.scam_type}  |  Confidence: ${result.confidence}%`

  ctx.font = '600 28px Inter, -apple-system, sans-serif'
  const explanationFont = '400 22px Inter, -apple-system, sans-serif'
  ctx.font = explanationFont
  const safeExplanation = maskSensitiveText(result.explanation || '')
  const expLines = wrapText(ctx, safeExplanation, CONTENT_W - 48)
  const cardH = 128 + expLines.length * 32

  ensureSpace(cardH + 24)
  current.ctx.fillStyle = '#11141c'
  current.ctx.strokeStyle = 'rgba(238, 240, 245, 0.14)'
  current.ctx.lineWidth = 2
  current.ctx.beginPath()
  current.ctx.roundRect(MARGIN_X, y, CONTENT_W, cardH, 16)
  current.ctx.fill()
  current.ctx.stroke()

  // Risk Score pill
  current.ctx.fillStyle = accent.bg
  current.ctx.beginPath()
  current.ctx.roundRect(MARGIN_X + 24, y + 24, 180, 44, 8)
  current.ctx.fill()
  current.ctx.font = '600 24px "JetBrains Mono", monospace'
  current.ctx.fillStyle = accent.color
  current.ctx.fillText(`Score ${scoreText}`, MARGIN_X + 40, y + 54)

  current.ctx.font = '600 24px Inter, -apple-system, sans-serif'
  current.ctx.fillStyle = '#eef0f5'
  current.ctx.fillText(verdictLine, MARGIN_X + 224, y + 54)

  let cardTextY = y + 102
  current.ctx.font = explanationFont
  current.ctx.fillStyle = '#a3a9b8'
  for (const line of expLines) {
    current.ctx.fillText(line, MARGIN_X + 24, cardTextY)
    cardTextY += 32
  }
  y += cardH + 40

  // 3. Red Flags Section
  ensureSpace(64)
  current.ctx.font = '600 26px Inter, -apple-system, sans-serif'
  current.ctx.fillStyle = '#38bdf8'
  current.ctx.fillText(
    isHi ? 'चेतावनी संकेत (Red Flags)' : 'Red Flags Detected',
    MARGIN_X,
    y,
  )
  y += 38

  const ruleFlags = result.rule_engine?.triggered_flags || []
  const aiFlags = result.red_flags || []

  if (ruleFlags.length === 0 && aiFlags.length === 0) {
    drawTextLines(
      [isHi ? '• कोई संदिग्ध संकेत नहीं मिला।' : '• No suspicious red flags or scam triggers matched.'],
      MARGIN_X,
      '400 21px Inter, -apple-system, sans-serif',
      '#a3a9b8',
      32,
    )
  } else {
    for (const flag of ruleFlags) {
      const title = `[${String(flag.severity || 'medium').toUpperCase()}] ${flag.name}`
      const reason = maskSensitiveText(flag.short_reason || '')
      const snippet = maskSensitiveText(flag.matched_text || '')
      current.ctx.font = '400 20px Inter, -apple-system, sans-serif'
      const reasonLines = wrapText(current.ctx, `${reason} (Matched: "${snippet}")`, CONTENT_W - 24)
      ensureSpace(34 + reasonLines.length * 28 + 14)

      drawTextLines([title], MARGIN_X, '600 21px "JetBrains Mono", monospace', '#eef0f5', 30)
      drawTextLines(reasonLines, MARGIN_X + 16, '400 20px Inter, -apple-system, sans-serif', '#a3a9b8', 28)
      y += 12
    }
    for (const item of aiFlags.slice(0, 4)) {
      const snippet = maskSensitiveText(item.snippet || '')
      const reason = maskSensitiveText(item.reason || '')
      current.ctx.font = '400 20px Inter, -apple-system, sans-serif'
      const lines = wrapText(current.ctx, `• "${snippet}" — ${reason}`, CONTENT_W - 16)
      drawTextLines(lines, MARGIN_X, '400 20px Inter, -apple-system, sans-serif', '#a3a9b8', 28)
      y += 8
    }
  }

  y += 18
  drawDivider()

  // 4. Recommended Actions (Do & Don't + Safe alternative)
  const guidance = getTailoredGuidance(result, lang)

  ensureSpace(60)
  current.ctx.font = '600 26px Inter, -apple-system, sans-serif'
  current.ctx.fillStyle = '#34d399'
  current.ctx.fillText(
    isHi ? 'सुझाए गए सुरक्षा कदम (Do & Don\'t)' : 'Recommended Actions (Do & Don\'t)',
    MARGIN_X,
    y,
  )
  y += 38

  drawTextLines([isHi ? 'क्या न करें (Don\'t):' : 'Don\'t:'], MARGIN_X, '600 22px Inter, -apple-system, sans-serif', '#f87171', 32)
  for (const item of guidance.donts) {
    current.ctx.font = '400 20px Inter, -apple-system, sans-serif'
    const lines = wrapText(current.ctx, `• ${item}`, CONTENT_W - 20)
    drawTextLines(lines, MARGIN_X + 12, '400 20px Inter, -apple-system, sans-serif', '#a3a9b8', 28)
  }

  y += 14
  drawTextLines([isHi ? 'क्या करें (Do):' : 'Do:'], MARGIN_X, '600 22px Inter, -apple-system, sans-serif', '#34d399', 32)
  for (const item of guidance.dos) {
    current.ctx.font = '400 20px Inter, -apple-system, sans-serif'
    const lines = wrapText(current.ctx, `• ${item}`, CONTENT_W - 20)
    drawTextLines(lines, MARGIN_X + 12, '400 20px Inter, -apple-system, sans-serif', '#a3a9b8', 28)
  }

  y += 16
  current.ctx.font = '400 20px Inter, -apple-system, sans-serif'
  const safeAltLines = wrapText(
    current.ctx,
    `${isHi ? 'सुरक्षित विकल्प' : 'Safe alternative'}: ${guidance.safeAlternative}`,
    CONTENT_W - 20,
  )
  drawTextLines(safeAltLines, MARGIN_X, '500 20px Inter, -apple-system, sans-serif', '#eef0f5', 28)

  // Footer helpline reminder on last page
  y = Math.max(y + 24, PAGE_H - 72)
  if (y > PAGE_H - 48) {
    current = createPageCanvas()
    pages.push(current)
    y = PAGE_H - 64
  }
  current.ctx.font = '400 18px "JetBrains Mono", monospace'
  current.ctx.fillStyle = '#7a8296'
  current.ctx.fillText(
    isHi
      ? 'हेल्पलाइन: 1930 पर कॉल करें या https://cybercrime.gov.in पर रिपोर्ट करें · संवेदनशील डेटा मास्क किया गया है'
      : 'Helpline: Call 1930 or report at https://cybercrime.gov.in · Sensitive data masked for privacy',
    MARGIN_X,
    y,
  )

  // Assemble PDF from canvases
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' })
  const pdfWidth = pdf.internal.pageSize.getWidth()
  const pdfHeight = pdf.internal.pageSize.getHeight()

  pages.forEach((p, idx) => {
    if (idx > 0) pdf.addPage()
    const imgData = p.canvas.toDataURL('image/png')
    pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight)
  })

  const filename = scanId
    ? `AI-Scam-Shield-Report-${scanId}.pdf`
    : 'AI-Scam-Shield-Report.pdf'
  pdf.save(filename)
}
