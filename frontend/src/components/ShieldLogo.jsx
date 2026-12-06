import { useLanguage } from '../i18n/LanguageContext'

export function ShieldLogo({ showTagline = false, size = 'md' }) {
  const { t } = useLanguage()
  const iconSize = size === 'sm' ? 24 : 28

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <div
        className="flex items-center justify-center rounded-[8px] bg-[#11141c] border hairline-strong p-1.5"
        aria-hidden="true"
      >
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 28 28"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M14 2.5L4.5 6.3V13.4C4.5 19.35 8.55 24.45 14 25.9C19.45 24.45 23.5 19.35 23.5 13.4V6.3L14 2.5Z"
            fill="#1a1e28"
            stroke="#38bdf8"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M10.25 14.2L12.75 16.7L18 11.4"
            stroke="#34d399"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <div className="flex flex-col">
        <span className="text-[16px] leading-none font-medium tracking-[-0.01em] text-[#eef0f5]">
          {t.brand.name}
        </span>
        {showTagline && (
          <span className="mt-1 text-[12px] leading-none font-mono text-[#a3a9b8]">
            {t.brand.tagline}
          </span>
        )}
      </div>
    </div>
  )
}
