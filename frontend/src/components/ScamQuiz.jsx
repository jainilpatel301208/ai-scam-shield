import { useEffect, useState } from 'react'
import {
  Award,
  CheckCircle2,
  Eye,
  HeartHandshake,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import { Card } from './ui/Card'
import { Badge } from './ui/Badge'
import { Button } from './ui/Button'
import { QUIZ_BADGES, QUIZ_QUESTIONS } from '../data/quizData'
import { useLanguage } from '../i18n/LanguageContext'

const QUIZ_STORAGE_KEY = 'ai_scam_shield_quiz_v1'

const BADGE_ICONS = {
  first_check: ShieldCheck,
  link_detective: Eye,
  scam_spotter: Award,
  empower_everyone: HeartHandshake,
}

function loadSavedQuizStats() {
  try {
    const raw = localStorage.getItem(QUIZ_STORAGE_KEY)
    return raw ? JSON.parse(raw) : { bestScore: 0, unlockedBadges: [] }
  } catch {
    return { bestScore: 0, unlockedBadges: [] }
  }
}

export function ScamQuiz() {
  const { lang } = useLanguage()
  const isHi = lang === 'hi'

  const [currentIdx, setCurrentIdx] = useState(0)
  const [selectedChoice, setSelectedChoice] = useState(null) // 'scam' | 'safe' | null
  const [answers, setAnswers] = useState({}) // { [qId]: 'scam' | 'safe' }
  const [completed, setCompleted] = useState(false)
  const [savedStats, setSavedStats] = useState(loadSavedQuizStats)

  const total = QUIZ_QUESTIONS.length
  const currentQ = QUIZ_QUESTIONS[currentIdx]

  const answeredCount = Object.keys(answers).length
  const currentScore = QUIZ_QUESTIONS.reduce(
    (sum, q) => (answers[q.id] === q.answer ? sum + 1 : sum),
    0,
  )

  useEffect(() => {
    const newlyUnlocked = QUIZ_BADGES.filter((b) => {
      if (b.mode === 'answered') return answeredCount >= b.threshold
      return currentScore >= b.threshold
    }).map((b) => b.id)

    setSavedStats((prev) => {
      const mergedBadges = Array.from(new Set([...(prev.unlockedBadges || []), ...newlyUnlocked]))
      const nextBest = Math.max(prev.bestScore || 0, currentScore)
      const next = { bestScore: nextBest, unlockedBadges: mergedBadges }
      try {
        localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(next))
      } catch {
        // Ignore storage errors cleanly
      }
      return next
    })
  }, [answeredCount, currentScore])

  const handleChoose = (choice) => {
    if (selectedChoice !== null) return
    setSelectedChoice(choice)
    setAnswers((prev) => ({ ...prev, [currentQ.id]: choice }))
  }

  const handleNext = () => {
    if (currentIdx + 1 < total) {
      setCurrentIdx((prev) => prev + 1)
      setSelectedChoice(null)
    } else {
      setCompleted(true)
    }
  }

  const handleRetake = () => {
    setCurrentIdx(0)
    setSelectedChoice(null)
    setAnswers({})
    setCompleted(false)
  }

  const isCorrect = selectedChoice === currentQ?.answer
  const progressPct = Math.round(((completed ? total : currentIdx + (selectedChoice ? 1 : 0)) / total) * 100)

  return (
    <Card variant="default" className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b hairline">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[20px] font-medium text-[#eef0f5]">
              {isHi ? 'क्या यह घोटाला है या सुरक्षित?' : 'Scam or Safe? Interactive Quiz'}
            </h2>
            <Badge tone="blue">10 {isHi ? 'प्रश्न' : 'scenarios'}</Badge>
          </div>
          <p className="text-[13px] text-[#7a8296]">
            {isHi
              ? '10 वास्तविक जैसे संदेश जांचें, तुरंत कारण जानें और बैज अनलॉक करें'
              : 'Test your instincts on 10 real-looking messages with instant explanations'}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="rounded-[8px] bg-[#07080d] border hairline px-3.5 py-2 text-right">
            <span className="block text-[11px] font-mono text-[#7a8296]">
              {isHi ? 'स्कोर' : 'Score'}
            </span>
            <span className="font-mono text-[16px] font-medium tabular-nums text-[#34d399]">
              {currentScore}/{total}
            </span>
          </div>

          <div className="rounded-[8px] bg-[#07080d] border hairline px-3.5 py-2 text-right">
            <span className="block text-[11px] font-mono text-[#7a8296]">
              {isHi ? 'सर्वश्रेष्ठ' : 'Best'}
            </span>
            <span className="font-mono text-[16px] font-medium tabular-nums text-[#eef0f5]">
              {savedStats.bestScore}/{total}
            </span>
          </div>
        </div>
      </div>

      {/* Progress bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[12px] font-mono text-[#7a8296] tabular-nums">
          <span>
            {completed
              ? isHi
                ? 'क्विज़ पूरा हुआ'
                : 'Quiz completed'
              : isHi
                ? `प्रश्न ${currentIdx + 1} / ${total}`
                : `Question ${currentIdx + 1} of ${total}`}
          </span>
          <span>{progressPct}%</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-[#1a1e28] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#38bdf8] transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Active Question or Completion Summary */}
      {!completed ? (
        <div className="space-y-5">
          {/* Realistic message box */}
          <div className="rounded-[12px] bg-[#07080d] border hairline p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] font-mono text-[#7a8296]">
              <div className="flex items-center gap-2">
                <Badge tone="neutral">{currentQ.channel}</Badge>
                <span>
                  {isHi ? 'प्रेषक:' : 'From:'}{' '}
                  <span className="text-[#a3a9b8]">{currentQ.sender}</span>
                </span>
              </div>
              <span className="tabular-nums">#{currentIdx + 1}</span>
            </div>

            <p className="font-mono text-[14px] leading-6 text-[#eef0f5] break-words">
              “{currentQ.message}”
            </p>
          </div>

          {/* Decision buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              disabled={selectedChoice !== null}
              onClick={() => handleChoose('scam')}
              className={`flex items-center justify-center gap-2.5 h-12 rounded-[10px] border text-[14px] font-medium cursor-pointer transition-[background-color,border-color] duration-150 disabled:cursor-default ${
                selectedChoice === 'scam'
                  ? currentQ.answer === 'scam'
                    ? 'bg-[#34d399]/15 border-[#34d399] text-[#34d399]'
                    : 'bg-[#e5484d]/15 border-[#e5484d] text-[#f87171]'
                  : selectedChoice !== null && currentQ.answer === 'scam'
                    ? 'bg-[#34d399]/10 border-[#34d399]/40 text-[#34d399]'
                    : 'bg-[#1a1e28] border hairline-strong text-[#eef0f5] hover:border-[#e5484d]/60 hover:bg-[#e5484d]/10'
              }`}
            >
              <ShieldAlert size={17} strokeWidth={1.5} aria-hidden="true" />
              <span>{isHi ? 'घोटाला (Scam)' : 'Scam'}</span>
            </button>

            <button
              type="button"
              disabled={selectedChoice !== null}
              onClick={() => handleChoose('safe')}
              className={`flex items-center justify-center gap-2.5 h-12 rounded-[10px] border text-[14px] font-medium cursor-pointer transition-[background-color,border-color] duration-150 disabled:cursor-default ${
                selectedChoice === 'safe'
                  ? currentQ.answer === 'safe'
                    ? 'bg-[#34d399]/15 border-[#34d399] text-[#34d399]'
                    : 'bg-[#e5484d]/15 border-[#e5484d] text-[#f87171]'
                  : selectedChoice !== null && currentQ.answer === 'safe'
                    ? 'bg-[#34d399]/10 border-[#34d399]/40 text-[#34d399]'
                    : 'bg-[#1a1e28] border hairline-strong text-[#eef0f5] hover:border-[#34d399]/60 hover:bg-[#34d399]/10'
              }`}
            >
              <ShieldCheck size={17} strokeWidth={1.5} aria-hidden="true" />
              <span>{isHi ? 'सुरक्षित (Safe)' : 'Safe'}</span>
            </button>
          </div>

          {/* Instant Feedback */}
          {selectedChoice !== null && (
            <div
              role="status"
              className={`rounded-[12px] border p-4 space-y-3 animate-enter ${
                isCorrect
                  ? 'bg-[#34d399]/10 border-[#34d399]/30'
                  : 'bg-[#e5484d]/10 border-[#e5484d]/30'
              }`}
            >
              <div className="flex items-center gap-2">
                {isCorrect ? (
                  <CheckCircle2 size={18} strokeWidth={1.5} className="text-[#34d399]" aria-hidden="true" />
                ) : (
                  <XCircle size={18} strokeWidth={1.5} className="text-[#f87171]" aria-hidden="true" />
                )}
                <span
                  className={`text-[14px] font-medium ${
                    isCorrect ? 'text-[#34d399]' : 'text-[#f87171]'
                  }`}
                >
                  {isCorrect
                    ? isHi
                      ? 'बिल्कुल सही!'
                      : 'Correct!'
                    : isHi
                      ? 'गलत उत्तर'
                      : 'Not quite'}
                </span>
              </div>

              <p className="text-[13px] leading-5 text-[#eef0f5]">
                {isHi ? currentQ.hiExplanation : currentQ.enExplanation}
              </p>

              <div className="pt-1 flex justify-end">
                <Button size="sm" variant="primary" onClick={handleNext}>
                  {currentIdx + 1 < total
                    ? isHi
                      ? 'अगला प्रश्न'
                      : 'Next message'
                    : isHi
                      ? 'अंतिम स्कोर देखें'
                      : 'View final score'}
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-[12px] bg-[#07080d] border hairline p-6 text-center space-y-4 animate-enter">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[10px] bg-[#34d399]/10 border border-[#34d399]/30">
            <HeartHandshake size={22} strokeWidth={1.5} className="text-[#34d399]" aria-hidden="true" />
          </div>

          <div className="space-y-1">
            <h3 className="text-[22px] font-medium text-[#eef0f5]">
              {isHi
                ? `आपने ${total} में से ${currentScore} सही पहचाने`
                : `You scored ${currentScore} out of ${total}`}
            </h3>
            <p className="mx-auto max-w-[34rem] text-[14px] leading-6 text-[#a3a9b8]">
              {currentScore >= 8
                ? isHi
                  ? 'शानदार! आप फर्जी लिंक, डिजिटल अरेस्ट और UPI जाल आसानी से पहचान सकते हैं। अपने परिवार के साथ भी ये नियम साझा करें।'
                  : 'Great instincts. You spotted deceptive links, UPI lures, and fake authority pressure—share these habits to empower everyone around you.'
                : isHi
                  ? 'अच्छा प्रयास! हर प्रश्न की व्याख्या से आपने नए संकेत सीखे। एक बार फिर अभ्यास करके अपना स्कोर बढ़ाएं।'
                  : 'Good practice. Reviewing why each message was risky builds fast instinct—retake the quiz anytime to sharpen your score.'}
            </p>
          </div>

          <div className="pt-1">
            <Button size="md" variant="primary" onClick={handleRetake}>
              <RotateCcw size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>{isHi ? 'क्विज़ दोबारा खेलें' : 'Retake quiz'}</span>
            </Button>
          </div>
        </div>
      )}

      {/* Learning Badges Shelf ('Empower Everyone') */}
      <div className="pt-5 border-t hairline space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-[#eef0f5]">
            {isHi ? 'सीखने के बैज (Empower Everyone)' : 'Learning badges · Empower Everyone'}
          </span>
          <span className="font-mono text-[12px] text-[#7a8296] tabular-nums">
            {savedStats.unlockedBadges?.length || 0}/{QUIZ_BADGES.length}{' '}
            {isHi ? 'अनलॉक' : 'unlocked'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {QUIZ_BADGES.map((badge) => {
            const Icon = BADGE_ICONS[badge.id] || Award
            const unlocked = (savedStats.unlockedBadges || []).includes(badge.id)

            return (
              <div
                key={badge.id}
                className={`rounded-[10px] border p-3.5 transition-colors duration-150 ${
                  unlocked
                    ? 'bg-[#1a1e28]/70 border-[#34d399]/35'
                    : 'bg-[#07080d] hairline opacity-60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon
                      size={16}
                      strokeWidth={1.5}
                      className={unlocked ? 'text-[#34d399]' : 'text-[#7a8296]'}
                      aria-hidden="true"
                    />
                    <span className="text-[13px] font-medium text-[#eef0f5]">
                      {isHi ? badge.hiTitle : badge.enTitle}
                    </span>
                  </div>
                  <Badge tone={unlocked ? 'green' : 'neutral'}>
                    {unlocked ? (isHi ? 'अर्जित' : 'Earned') : (isHi ? 'लॉक' : 'Locked')}
                  </Badge>
                </div>
                <p className="mt-1.5 text-[12px] leading-4 text-[#a3a9b8]">
                  {isHi ? badge.hiDesc : badge.enDesc}
                </p>
              </div>
            )
          })}
        </div>
      </div>
    </Card>
  )
}
