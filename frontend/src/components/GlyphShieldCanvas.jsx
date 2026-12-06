import { useEffect, useRef } from 'react'
import { useLanguage } from '../i18n/LanguageContext'

const GLYPH_CHARS = ' .·:/01{}#<>$'

const PINNED_CALLOUTS = [
  {
    key: 'senderSpoofed',
    tone: 'blue',
    anchorX: '24%',
    anchorY: '26%',
    tagClass: 'left-[4%] top-[10%]',
    stem: { x1: '18%', y1: '18%', x2: '24%', y2: '26%' },
  },
  {
    key: 'shieldActive',
    tone: 'green',
    anchorX: '54%',
    anchorY: '48%',
    tagClass: 'left-[59%] top-[24%]',
    stem: { x1: '62%', y1: '31%', x2: '54%', y2: '48%' },
  },
  {
    key: 'urgencyCue',
    tone: 'green',
    anchorX: '44%',
    anchorY: '66%',
    tagClass: 'left-[16%] bottom-[16%]',
    stem: { x1: '27%', y1: '77%', x2: '44%', y2: '66%' },
  },
  {
    key: 'blockedLink',
    tone: 'blue',
    anchorX: '74%',
    anchorY: '58%',
    tagClass: 'right-[6%] bottom-[18%]',
    stem: { x1: '82%', y1: '74%', x2: '74%', y2: '58%' },
  },
]

function paintShieldScene(ctx, cols, rows) {
  ctx.clearRect(0, 0, cols, rows)

  // Deep atmospheric ink-blue wash on right half, fading cleanly to black at edges
  const bgGrad = ctx.createRadialGradient(
    cols * 0.54,
    rows * 0.48,
    rows * 0.06,
    cols * 0.54,
    rows * 0.48,
    cols * 0.52,
  )
  bgGrad.addColorStop(0, '#1d4ed8')
  bgGrad.addColorStop(0.45, '#0f2557')
  bgGrad.addColorStop(0.8, '#08122b')
  bgGrad.addColorStop(1, '#000000')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, cols, rows)

  // Incoming threat trajectories deflected at shield boundary
  ctx.save()
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)'
  ctx.lineWidth = Math.max(1, rows * 0.025)
  for (let i = 0; i < 4; i++) {
    ctx.beginPath()
    const startX = cols * 0.94
    const startY = rows * (0.28 + i * 0.14)
    const hitX = cols * 0.66
    const hitY = rows * (0.36 + i * 0.09)
    ctx.moveTo(startX, startY)
    ctx.quadraticCurveTo(cols * 0.8, rows * (0.3 + i * 0.1), hitX, hitY)
    ctx.stroke()
  }
  ctx.restore()

  // Shield geometry (lit from upper-left like unslop paper plane)
  const cx = cols * 0.52
  const cy = rows * 0.48
  const w = cols * 0.38
  const h = rows * 0.64

  const topY = cy - h * 0.5
  const shoulderY = cy - h * 0.28
  const midY = cy + h * 0.05
  const bottomY = cy + h * 0.5

  // Left lit facet (bright white-cyan)
  const leftFacet = ctx.createLinearGradient(cx - w * 0.5, topY, cx, bottomY)
  leftFacet.addColorStop(0, '#f8fafc')
  leftFacet.addColorStop(0.55, '#bae6fd')
  leftFacet.addColorStop(1, '#38bdf8')

  ctx.beginPath()
  ctx.moveTo(cx, topY)
  ctx.lineTo(cx - w * 0.5, shoulderY)
  ctx.quadraticCurveTo(cx - w * 0.48, midY, cx, bottomY)
  ctx.closePath()
  ctx.fillStyle = leftFacet
  ctx.fill()

  // Right shaded facet (cobalt-slate to emerald edge)
  const rightFacet = ctx.createLinearGradient(cx, topY, cx + w * 0.5, bottomY)
  rightFacet.addColorStop(0, '#93c5fd')
  rightFacet.addColorStop(0.5, '#2563eb')
  rightFacet.addColorStop(1, '#1e3a8a')

  ctx.beginPath()
  ctx.moveTo(cx, topY)
  ctx.lineTo(cx + w * 0.5, shoulderY)
  ctx.quadraticCurveTo(cx + w * 0.48, midY, cx, bottomY)
  ctx.closePath()
  ctx.fillStyle = rightFacet
  ctx.fill()

  // Emerald verification core inside shield
  ctx.beginPath()
  ctx.strokeStyle = '#34d399'
  ctx.lineWidth = Math.max(2, rows * 0.075)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.moveTo(cx - w * 0.17, cy + h * 0.02)
  ctx.lineTo(cx - w * 0.03, cy + h * 0.14)
  ctx.lineTo(cx + w * 0.2, cy - h * 0.12)
  ctx.stroke()

  // Subtle rim highlight along top-left edge
  ctx.beginPath()
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = Math.max(1, rows * 0.025)
  ctx.moveTo(cx, topY)
  ctx.lineTo(cx - w * 0.5, shoulderY)
  ctx.stroke()
}

export function GlyphShieldCanvas() {
  const { t } = useLanguage()
  const containerRef = useRef(null)
  const canvasRef = useRef(null)

  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return

    let frameId = 0
    let observer = null
    let isVisible = true

    const setup = () => {
      const rect = container.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return

      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const cssWidth = Math.floor(rect.width)
      const cssHeight = Math.floor(rect.height)

      canvas.width = cssWidth * dpr
      canvas.height = cssHeight * dpr
      canvas.style.width = `${cssWidth}px`
      canvas.style.height = `${cssHeight}px`

      const ctx = canvas.getContext('2d')
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const cell = 8
      const cols = Math.floor(cssWidth / cell)
      const rows = Math.floor(cssHeight / cell)
      if (cols <= 0 || rows <= 0) return

      // Sample source scene once
      const samplerCanvas = document.createElement('canvas')
      samplerCanvas.width = cols
      samplerCanvas.height = rows
      const samplerCtx = samplerCanvas.getContext('2d', { willReadFrequently: true })
      paintShieldScene(samplerCtx, cols, rows)
      const pixels = samplerCtx.getImageData(0, 0, cols, rows).data

      // Pre-bake glyph atlas
      const atlas = document.createElement('canvas')
      atlas.width = cell * GLYPH_CHARS.length
      atlas.height = cell
      const pen = atlas.getContext('2d')
      pen.font = `500 ${cell + 1}px "JetBrains Mono", monospace`
      pen.textAlign = 'center'
      pen.textBaseline = 'middle'
      pen.fillStyle = '#ffffff'
      ;[...GLYPH_CHARS].forEach((char, idx) => {
        pen.fillText(char, idx * cell + cell / 2, cell / 2)
      })

      // Build active cells list
      const cells = []
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const idx = (y * cols + x) * 4
          const r = pixels[idx]
          const g = pixels[idx + 1]
          const b = pixels[idx + 2]
          const light = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
          if (light < 0.05) continue
          cells.push({
            x,
            y,
            light,
            color: `rgb(${r},${g},${b})`,
            seed: Math.random(),
          })
        }
      }

      const tinted = document.createElement('canvas')
      tinted.width = cell
      tinted.height = cell
      const tintCtx = tinted.getContext('2d')

      const draw = (step) => {
        ctx.clearRect(0, 0, cssWidth, cssHeight)
        for (const c of cells) {
          const jitter = Math.sin(c.seed * 999 + step) > 0.93 ? 1 : 0
          const pick = Math.min(
            GLYPH_CHARS.length - 1,
            Math.max(1, Math.floor(c.light * (GLYPH_CHARS.length - 1)) + jitter),
          )
          tintCtx.globalCompositeOperation = 'copy'
          tintCtx.drawImage(atlas, pick * cell, 0, cell, cell, 0, 0, cell, cell)
          tintCtx.globalCompositeOperation = 'source-in'
          tintCtx.fillStyle = c.color
          tintCtx.fillRect(0, 0, cell, cell)
          ctx.drawImage(tinted, c.x * cell, c.y * cell)
        }
      }

      let last = 0
      let step = 0
      const fps = 8

      draw(0)

      const loop = (now) => {
        frameId = requestAnimationFrame(loop)
        if (!isVisible || now - last < 1000 / fps) return
        last = now
        draw(++step)
      }

      cancelAnimationFrame(frameId)
      frameId = requestAnimationFrame(loop)
    }

    observer = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting
    })
    observer.observe(canvas)

    setup()
    const resizeObserver = new ResizeObserver(() => setup())
    resizeObserver.observe(container)

    return () => {
      cancelAnimationFrame(frameId)
      observer?.disconnect()
      resizeObserver.disconnect()
    }
  }, [])

  return (
    <div
      ref={containerRef}
      className="relative h-[320px] sm:h-[400px] lg:h-[440px] w-full select-none"
      aria-label="Glyph illustration of a digital shield deflecting incoming scam links"
    >
      {/* Glyph canvas with soft edge mask so it melts cleanly into #0b0d14 */}
      <canvas
        ref={canvasRef}
        className="block h-full w-full"
        style={{
          maskImage: 'radial-gradient(closest-side, #000 72%, transparent 100%)',
          WebkitMaskImage: 'radial-gradient(closest-side, #000 72%, transparent 100%)',
        }}
      />

      {/* Leader stems connecting pinned callouts to anchor dots */}
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full hidden sm:block"
        aria-hidden="true"
      >
        {PINNED_CALLOUTS.map((item) => (
          <g key={item.key}>
            <line
              x1={item.stem.x1}
              y1={item.stem.y1}
              x2={item.stem.x2}
              y2={item.stem.y2}
              stroke={item.tone === 'green' ? 'rgba(52, 211, 153, 0.7)' : 'rgba(56, 189, 248, 0.7)'}
              strokeWidth="1"
            />
            <circle
              cx={item.anchorX}
              cy={item.anchorY}
              r="3"
              fill={item.tone === 'green' ? '#34d399' : '#38bdf8'}
              stroke="#07080d"
              strokeWidth="1.5"
            />
          </g>
        ))}
      </svg>

      {/* Pinned forensic callout tags */}
      {PINNED_CALLOUTS.map((item) => (
        <div
          key={item.key}
          className={`hidden sm:inline-flex absolute ${item.tagClass} items-center rounded-[6px] px-2.5 py-1 text-[12px] font-mono font-medium leading-4 shadow-[0_2px_10px_rgba(0,0,0,0.45)] ${
            item.tone === 'green'
              ? 'bg-[#34d399] text-[#07080d]'
              : 'bg-[#38bdf8] text-[#07080d]'
          }`}
        >
          {t.hero.callouts[item.key]}
        </div>
      ))}
    </div>
  )
}
