export function Tabs({ items, activeId, onChange, ariaLabel = 'Tabs', className = '' }) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`grid grid-cols-2 sm:inline-flex sm:flex-wrap gap-1 p-1 rounded-[12px] bg-[#07080d] border hairline ${className}`}
    >
      {items.map((item) => {
        const Icon = item.icon
        const isActive = item.id === activeId

        return (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onChange(item.id)}
            className={`inline-flex items-center justify-center sm:justify-start gap-2 h-10 px-3.5 rounded-[8px] text-[14px] font-medium cursor-pointer transition-[background-color,color,border-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8] ${
              isActive
                ? 'bg-[#1a1e28] text-[#eef0f5] border hairline-strong shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                : 'text-[#a3a9b8] border border-transparent hover:text-[#eef0f5] hover:bg-[#11141c]'
            }`}
          >
            {Icon && (
              <Icon
                size={16}
                strokeWidth={1.5}
                className={isActive ? 'text-[#38bdf8]' : 'text-[#7a8296]'}
                aria-hidden="true"
              />
            )}
            <span>{item.label}</span>
          </button>
        )
      })}
    </div>
  )
}
