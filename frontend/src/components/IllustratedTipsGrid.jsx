import { Card } from './ui/Card'
import { ILLUSTRATED_TIPS } from '../data/quizData'
import { useLanguage } from '../i18n/LanguageContext'

function TipIllustration({ visual, lang }) {
  if (visual === 'urlBar') {
    return (
      <svg viewBox="0 0 220 76" className="w-full h-[76px]" aria-hidden="true">
        <rect x="4" y="8" width="212" height="26" rx="6" fill="#07080d" stroke="rgba(238,240,245,0.12)" />
        <circle cx="18" cy="21" r="4" fill="#34d399" />
        <text x="30" y="25" fill="#eef0f5" fontSize="11" fontFamily="JetBrains Mono, monospace">
          sbi.co.in
        </text>
        <text x="155" y="25" fill="#34d399" fontSize="10" fontFamily="JetBrains Mono, monospace">
          {lang === 'hi' ? 'सही' : 'REAL'}
        </text>

        <rect x="4" y="42" width="212" height="26" rx="6" fill="#07080d" stroke="rgba(229,72,77,0.45)" />
        <circle cx="18" cy="55" r="4" fill="#e5484d" />
        <text x="30" y="59" fill="#fca5a5" fontSize="11" fontFamily="JetBrains Mono, monospace">
          sbi-kyc.xyz
        </text>
        <text x="155" y="59" fill="#f87171" fontSize="10" fontFamily="JetBrains Mono, monospace">
          {lang === 'hi' ? 'नकली' : 'FAKE'}
        </text>
      </svg>
    )
  }

  if (visual === 'qrDirection') {
    return (
      <svg viewBox="0 0 220 76" className="w-full h-[76px]" aria-hidden="true">
        <rect x="8" y="12" width="52" height="52" rx="8" fill="#07080d" stroke="rgba(238,240,245,0.14)" />
        <rect x="17" y="21" width="12" height="12" rx="2" fill="none" stroke="#38bdf8" strokeWidth="1.5" />
        <rect x="39" y="21" width="12" height="12" rx="2" fill="none" stroke="#38bdf8" strokeWidth="1.5" />
        <rect x="17" y="43" width="12" height="12" rx="2" fill="none" stroke="#38bdf8" strokeWidth="1.5" />
        <rect x="39" y="43" width="10" height="10" rx="2" fill="#34d399" />

        <path d="M74 38H124M117 31L125 38L117 45" stroke="#e5484d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

        <rect x="136" y="18" width="76" height="40" rx="8" fill="#07080d" stroke="rgba(229,72,77,0.4)" />
        <text x="146" y="36" fill="#eef0f5" fontSize="10" fontFamily="JetBrains Mono, monospace">
          UPI PIN
        </text>
        <text x="146" y="50" fill="#f87171" fontSize="10" fontFamily="JetBrains Mono, monospace">
          {lang === 'hi' ? 'पैसे बाहर' : 'Money OUT'}
        </text>
      </svg>
    )
  }

  if (visual === 'otpGuard') {
    return (
      <svg viewBox="0 0 220 76" className="w-full h-[76px]" aria-hidden="true">
        <rect x="8" y="16" width="124" height="44" rx="8" fill="#07080d" stroke="rgba(238,240,245,0.14)" />
        <text x="20" y="34" fill="#7a8296" fontSize="10" fontFamily="JetBrains Mono, monospace">
          OTP
        </text>
        <text x="20" y="50" fill="#eef0f5" fontSize="14" fontFamily="JetBrains Mono, monospace" letterSpacing="3">
          ••••••
        </text>

        <rect x="144" y="16" width="68" height="44" rx="8" fill="rgba(52,211,153,0.1)" stroke="rgba(52,211,153,0.35)" />
        <path
          d="M178 26L167 30V38C167 44.5 171.6 49.8 178 51.4C184.4 49.8 189 44.5 189 38V30L178 26Z"
          fill="none"
          stroke="#34d399"
          strokeWidth="1.6"
        />
        <path d="M174 38L177 41L183 35" stroke="#34d399" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 220 76" className="w-full h-[76px]" aria-hidden="true">
      <rect x="8" y="16" width="82" height="44" rx="8" fill="#07080d" stroke="rgba(229,72,77,0.4)" />
      <text x="20" y="35" fill="#fca5a5" fontSize="10" fontFamily="JetBrains Mono, monospace">
        {lang === 'hi' ? 'फर्जी कॉल' : 'THREAT'}
      </text>
      <text x="20" y="50" fill="#f87171" fontSize="10" fontFamily="JetBrains Mono, monospace">
        {lang === 'hi' ? 'कॉल काटें' : 'Hang up'}
      </text>

      <path d="M98 38H118" stroke="#7a8296" strokeWidth="1.5" strokeDasharray="3 3" />

      <rect x="126" y="16" width="86" height="44" rx="8" fill="rgba(56,189,248,0.08)" stroke="rgba(56,189,248,0.35)" />
      <text x="138" y="35" fill="#38bdf8" fontSize="10" fontFamily="JetBrains Mono, monospace">
        {lang === 'hi' ? 'आधिकारिक ऐप' : 'OFFICIAL APP'}
      </text>
      <text x="138" y="50" fill="#34d399" fontSize="10" fontFamily="JetBrains Mono, monospace">
        {lang === 'hi' ? 'स्वयं जांचें' : 'Verify'}
      </text>
    </svg>
  )
}

export function IllustratedTipsGrid() {
  const { lang } = useLanguage()

  return (
    <div className="space-y-4">
      <h2 className="text-[20px] font-medium text-[#eef0f5]">
        {lang === 'hi' ? 'त्वरित सुरक्षा नियम' : 'Quick safety rules'}
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {ILLUSTRATED_TIPS.map((tip) => {
          const copy = tip[lang] || tip.en
          return (
            <Card key={tip.id} variant="default" className="p-4 flex flex-col gap-3">
              <div className="rounded-[10px] bg-[#11141c] border hairline p-2">
                <TipIllustration visual={tip.visual} lang={lang} />
              </div>
              <div className="space-y-1">
                <h3 className="text-[14px] font-medium text-[#eef0f5]">{copy.title}</h3>
                <p className="text-[13px] leading-5 text-[#a3a9b8]">{copy.body}</p>
              </div>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
