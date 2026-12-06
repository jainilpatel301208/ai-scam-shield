export function Badge({ children, tone = 'neutral', className = '' }) {
  const tones = {
    neutral: 'bg-[#1a1e28] text-[#a3a9b8] border hairline',
    blue: 'bg-[#38bdf8]/10 text-[#38bdf8] border border-[#38bdf8]/25',
    green: 'bg-[#34d399]/10 text-[#34d399] border border-[#34d399]/25',
    warn: 'bg-[#f59e0b]/10 text-[#f59e0b] border border-[#f59e0b]/25',
    danger: 'bg-[#e5484d]/10 text-[#f87171] border border-[#e5484d]/25',
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-[12px] leading-4 font-mono tabular-nums ${tones[tone] || tones.neutral} ${className}`}
    >
      {children}
    </span>
  )
}
