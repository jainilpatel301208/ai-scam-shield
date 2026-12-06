export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-[8px] font-medium whitespace-nowrap select-none cursor-pointer transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8] disabled:opacity-50 disabled:pointer-events-none'

  const variants = {
    primary:
      'bg-[#eef0f5] text-[#0b0d14] hover:bg-[#ffffff] shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]',
    accentGreen:
      'bg-[#34d399] text-[#07080d] hover:bg-[#4ade80] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]',
    accentBlue:
      'bg-[#38bdf8] text-[#07080d] hover:bg-[#5cc9fa] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]',
    secondary:
      'bg-[#1a1e28] text-[#eef0f5] border hairline-strong hover:bg-[#222734] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]',
    ghost:
      'bg-transparent text-[#a3a9b8] hover:text-[#eef0f5] hover:bg-[#1a1e28]/70',
  }

  const sizes = {
    sm: 'h-9 px-3.5 text-[13px]',
    md: 'h-11 px-4 text-[14px]',
    lg: 'h-12 px-5 text-[15px]',
  }

  return (
    <button
      type={type}
      className={`${base} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
