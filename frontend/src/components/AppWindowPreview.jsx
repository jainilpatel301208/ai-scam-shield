import { Globe, Image as ImageIcon, Mail, MessageSquare, Search, ShieldCheck } from 'lucide-react'
import { ShieldLogo } from './ShieldLogo'
import { InspectionPreviewCard } from './InspectionPreviewCard'
import { useLanguage } from '../i18n/LanguageContext'

const SIDEBAR_ICONS = {
  message: { icon: MessageSquare, count: 'SMS' },
  email: { icon: Mail, count: 'MIME' },
  url: { icon: Globe, count: 'DNS' },
  screenshot: { icon: ImageIcon, count: 'OCR' },
}

const ACCENT_BY_CHANNEL = {
  message: 'text-[#38bdf8]',
  email: 'text-[#38bdf8]',
  url: 'text-[#34d399]',
  screenshot: 'text-[#34d399]',
}

export function AppWindowPreview({ onSelectChannel }) {
  const { t } = useLanguage()

  return (
    <div className="rounded-[16px] bg-[#0f1117] border hairline-strong overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.65)]">
      {/* Window chrome bar */}
      <div className="flex items-center justify-between px-4 h-10 bg-[#07080d] border-b hairline">
        <div className="flex items-center gap-2" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-[#2a2f3d]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#2a2f3d]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#2a2f3d]" />
        </div>
        <span className="font-mono text-[12px] text-[#7a8296]">
          {t.appWindow.title}
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono text-[12px] text-[#34d399]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#34d399]" aria-hidden="true" />
          {t.appWindow.ready}
        </span>
      </div>

      {/* App workspace shell */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Sidebar */}
        <aside className="lg:col-span-3 bg-[#0b0d14] border-b lg:border-b-0 lg:border-r hairline p-4 flex flex-col gap-5">
          <ShieldLogo size="sm" />

          <div className="flex items-center justify-between h-9 px-3 rounded-[8px] bg-[#11141c] border hairline text-[13px] text-[#7a8296]">
            <span className="flex items-center gap-2">
              <Search size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>{t.appWindow.filterScans}</span>
            </span>
            <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-[4px] bg-[#1a1e28] text-[#a3a9b8]">
              /
            </span>
          </div>

          <div>
            <p className="px-2 mb-2 text-[12px] text-[#7a8296]">{t.appWindow.channels}</p>
            <div className="space-y-1">
              {Object.entries(SIDEBAR_ICONS).map(([id, meta], idx) => {
                const Icon = meta.icon
                const active = idx === 0
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectChannel(id)}
                    className={`w-full flex items-center justify-between h-9 px-2.5 rounded-[8px] text-[13px] cursor-pointer transition-colors duration-150 ${
                      active
                        ? 'bg-[#1a1e28] text-[#eef0f5] border hairline-strong shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]'
                        : 'text-[#a3a9b8] border border-transparent hover:bg-[#11141c] hover:text-[#eef0f5]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon
                        size={15}
                        strokeWidth={1.5}
                        className={active ? 'text-[#38bdf8]' : 'text-[#7a8296]'}
                        aria-hidden="true"
                      />
                      <span>{t.analyze.tabs[id]}</span>
                    </span>
                    <span className="font-mono text-[11px] text-[#7a8296]">{meta.count}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="mt-auto pt-4 border-t hairline hidden lg:flex items-center gap-2 text-[12px] text-[#7a8296]">
            <ShieldCheck size={15} strokeWidth={1.5} className="text-[#34d399]" aria-hidden="true" />
            <span>{t.brand.tagline}</span>
          </div>
        </aside>

        {/* Main workspace canvas */}
        <div className="lg:col-span-9 p-5 sm:p-6 bg-[#0b0d14]/60 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[12px] font-mono text-[#7a8296]">{t.appWindow.overviewLabel}</p>
              <h2 className="mt-1 text-[22px] sm:text-[26px] leading-[1.15] font-medium text-[#eef0f5]">
                {t.appWindow.sampleTitle}{' '}
                <span className="text-[#7a8296] font-normal">#SCN-104</span>
              </h2>
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-[8px] bg-[#07080d] border hairline">
              {t.appWindow.pillars.map((pillar, index) => (
                <span
                  key={pillar}
                  className={`px-2.5 py-1 rounded-[6px] text-[12px] ${
                    index === 0
                      ? 'bg-[#1a1e28] font-medium text-[#eef0f5]'
                      : 'text-[#a3a9b8]'
                  }`}
                >
                  {pillar}
                </span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            {t.appWindow.channelCards.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => onSelectChannel(card.id)}
                className="text-left rounded-[12px] bg-[#11141c] border hairline p-4 cursor-pointer transition-[background-color,border-color] duration-150 hover:bg-[#1a1e28] hover:border-[#eef0f5]/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8]"
              >
                <p className="text-[12px] text-[#7a8296]">{card.label}</p>
                <p className="mt-2 text-[20px] leading-none font-medium tracking-[-0.01em] text-[#eef0f5]">
                  {card.figure}
                </p>
                <p className={`mt-2 text-[12px] font-mono ${ACCENT_BY_CHANNEL[card.id]}`}>
                  {card.sub}
                </p>
              </button>
            ))}
          </div>

          <InspectionPreviewCard />
        </div>
      </div>
    </div>
  )
}
