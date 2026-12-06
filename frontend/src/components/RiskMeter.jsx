import { useEffect, useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'

const SIZE = 164
const STROKE = 10
const RADIUS = (SIZE - STROKE) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

function resolveRiskTone(score, riskLevel) {
  const normalized = (riskLevel || '').toLowerCase()
  if (normalized === 'safe' || (!normalized && score <= 30)) {
    return {
      key: 'Safe',
      stroke: '#34d399',
      textClass: 'text-[#34d399]',
    }
  }
  if (normalized === 'suspicious' || (!normalized && score <= 69)) {
    return {
      key: 'Suspicious',
      stroke: '#f59e0b',
      textClass: 'text-[#f59e0b]',
    }
  }
  return {
    key: 'Dangerous',
    stroke: '#e5484d',
    textClass: 'text-[#f87171]',
  }
}

export function RiskMeter({ score = 0, riskLevel }) {
  const { t } = useLanguage()
  const clamped = Math.max(0, Math.min(100, Math.round(score)))
  const [animatedValue, setAnimatedValue] = useState(0)

  useEffect(() => {
    let rafId = 0
    const duration = 680
    const start = performance.now()

    const tick = (now) => {
      const elapsed = now - start
      const progress = Math.min(1, elapsed / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      setAnimatedValue(Math.round(clamped * eased))
      if (progress < 1) {
        rafId = requestAnimationFrame(tick)
      }
    }

    setAnimatedValue(0)
    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [clamped])

  const tone = resolveRiskTone(clamped, riskLevel)
  const label = t.results.riskLevels[tone.key] || tone.key
  const dashOffset = CIRCUMFERENCE * (1 - animatedValue / 100)

  return (
    <div
      role="img"
      aria-label={`Risk score ${clamped} out of 100, rated ${label}`}
      className="relative inline-flex items-center justify-center select-none"
      style={{ width: SIZE, height: SIZE }}
    >
      <svg
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="-rotate-90"
      >
        {/* Background track */}
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke="rgba(238, 240, 245, 0.08)"
          strokeWidth={STROKE}
        />

        {/* Animated score arc */}
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke={tone.stroke}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={dashOffset}
        />
      </svg>

      {/* Center readout */}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <div className="flex items-baseline gap-0.5">
          <span className="font-mono text-[34px] leading-none font-medium tabular-nums text-[#eef0f5]">
            {animatedValue}
          </span>
          <span className="font-mono text-[13px] text-[#7a8296]">/100</span>
        </div>
        <span className={`mt-1.5 text-[12px] font-mono font-medium ${tone.textClass}`}>
          {label}
        </span>
      </div>
    </div>
  )
}
