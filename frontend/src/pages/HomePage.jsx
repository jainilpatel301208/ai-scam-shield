import { HeroSection } from '../components/HeroSection'
import { AppWindowPreview } from '../components/AppWindowPreview'

export function HomePage({ onOpenAnalyze, onOpenLearn }) {
  return (
    <div className="bg-[#0b0d14]">
      <HeroSection
        onStartAnalyze={() => onOpenAnalyze('message')}
        onOpenLearn={onOpenLearn}
      />

      {/* Product window rising below the hero */}
      <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 -mt-8 sm:-mt-14 pb-20 relative z-20">
        <AppWindowPreview onSelectChannel={onOpenAnalyze} />
      </section>
    </div>
  )
}
