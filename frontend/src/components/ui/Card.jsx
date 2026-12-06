export function Card({ children, variant = 'default', className = '', ...props }) {
  const variants = {
    default: 'bg-[#11141c] border hairline',
    raised: 'bg-[#1a1e28] border hairline-strong',
    deep: 'bg-[#07080d] border hairline',
  }

  return (
    <div
      className={`rounded-[16px] ${variants[variant] || variants.default} ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}
