import { Card } from './ui/Card'
import { useLanguage } from '../i18n/LanguageContext'

function SkeletonBar({ className = '' }) {
  return (
    <div
      className={`rounded-[6px] bg-[#1a1e28] relative overflow-hidden ${className}`}
      aria-hidden="true"
    >
      <div
        className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-[#eef0f5]/[0.05] to-transparent"
        style={{ animation: 'skeletonSweep 1.4s cubic-bezier(0.22, 1, 0.36, 1) infinite' }}
      />
    </div>
  )
}

export function ResultsSkeleton({ channelLabel = 'Content' }) {
  const { t } = useLanguage()

  return (
    <div className="space-y-6 animate-enter" aria-busy="true" aria-label="Analyzing submission">
      {/* Status bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-6 border-b hairline">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#38bdf8]" aria-hidden="true" />
            <span className="font-mono text-[12px] text-[#38bdf8]">
              {channelLabel} · {t.results.inspecting}
            </span>
          </div>
          <SkeletonBar className="h-8 w-64 sm:w-80" />
        </div>
        <SkeletonBar className="h-9 w-36 rounded-[8px]" />
      </div>

      {/* Top verdict + meter + summary card skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card variant="default" className="lg:col-span-5 p-6 flex flex-col items-center justify-center gap-4">
          <div className="h-[164px] w-[164px] rounded-full border-[10px] border-[#1a1e28]" />
          <SkeletonBar className="h-6 w-28" />
          <SkeletonBar className="h-4 w-44" />
        </Card>

        <Card variant="default" className="lg:col-span-7 p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <SkeletonBar className="h-6 w-32" />
            <SkeletonBar className="h-6 w-24" />
          </div>
          <SkeletonBar className="h-7 w-3/4" />
          <div className="space-y-2.5 pt-2">
            <SkeletonBar className="h-4 w-full" />
            <SkeletonBar className="h-4 w-11/12" />
            <SkeletonBar className="h-4 w-4/5" />
          </div>
          <div className="grid grid-cols-3 gap-3 pt-4 border-t hairline">
            <SkeletonBar className="h-14 w-full rounded-[10px]" />
            <SkeletonBar className="h-14 w-full rounded-[10px]" />
            <SkeletonBar className="h-14 w-full rounded-[10px]" />
          </div>
        </Card>
      </div>

      {/* Red flags + Recommended actions skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card variant="default" className="lg:col-span-7 p-6 space-y-3">
          <SkeletonBar className="h-5 w-40 mb-4" />
          <SkeletonBar className="h-16 w-full rounded-[10px]" />
          <SkeletonBar className="h-16 w-full rounded-[10px]" />
          <SkeletonBar className="h-16 w-full rounded-[10px]" />
        </Card>

        <Card variant="default" className="lg:col-span-5 p-6 space-y-3">
          <SkeletonBar className="h-5 w-44 mb-4" />
          <SkeletonBar className="h-12 w-full rounded-[10px]" />
          <SkeletonBar className="h-12 w-full rounded-[10px]" />
          <SkeletonBar className="h-12 w-full rounded-[10px]" />
        </Card>
      </div>
    </div>
  )
}
