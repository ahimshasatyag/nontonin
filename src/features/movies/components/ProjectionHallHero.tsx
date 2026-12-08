import { motion, useReducedMotion } from 'motion/react'
import {
  ApertureReveal,
  EASE_OUT_EXPO,
  Reveal,
} from '@/components/motion/Reveal'
import { HeroLogo3D } from '@/features/movies/components/HeroLogo3D'
import type { ShowtimeItem } from '@/types/cinema'
import type { TmdbMovieSummary } from '@/types/tmdb'

interface FeaturedSlot {
  movie: TmdbMovieSummary
  showtime: ShowtimeItem
}

interface ProjectionHallHeroProps {
  featuredSlots: FeaturedSlot[]
  onOpenSeatSelection: (movie: TmdbMovieSummary, showtime: ShowtimeItem) => void
}

function ArrowRightIcon() {
  return (
    <svg
      aria-hidden="true"
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="shrink-0 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
    >
      <path d="M2.5 8h10.5M9 4l4 4-4 4" />
    </svg>
  )
}

export function ProjectionHallHero({
  featuredSlots,
  onOpenSeatSelection,
}: ProjectionHallHeroProps) {
  const reduced = useReducedMotion()
  const primaryFeatured = featuredSlots[0] ?? null

  return (
    <section
      aria-label="Ruang pembuka Nontonin"
      className="on-amber projection-hall-bg relative overflow-hidden pt-[84px] text-[#0b0b0b] md:pt-[96px]"
    >
      {/* Soft overhead ceiling reflection glow (no hard horizontal seam) */}
      <div
        aria-hidden="true"
        className="projection-ceiling-reflection pointer-events-none absolute inset-x-0 top-0 h-[180px] md:h-[220px]"
      />

      {/* Primary projection sun disc */}
      <motion.div
        aria-hidden="true"
        initial={reduced ? { opacity: 0.92 } : { opacity: 0.52, scale: 0.95 }}
        animate={{ opacity: 0.92, scale: 1 }}
        transition={{ duration: reduced ? 0.12 : 0.72, ease: EASE_OUT_EXPO }}
        className="pointer-events-none absolute right-[12%] top-[156px] h-[256px] w-[256px] -translate-y-1/2 rounded-full blur-[2px] md:right-[16%] md:top-[206px] md:h-[360px] md:w-[360px]"
        style={{
          background:
            'radial-gradient(circle, #fff7cc 0%, #ffd55a 46%, rgba(255,194,74,0.22) 68%, rgba(229,163,43,0) 78%)',
        }}
      />
      <motion.div
        aria-hidden="true"
        initial={reduced ? { opacity: 0.78 } : { opacity: 0.45, scale: 0.96 }}
        animate={{ opacity: 0.78, scale: 1 }}
        transition={{ duration: reduced ? 0.12 : 0.82, ease: EASE_OUT_EXPO }}
        className="pointer-events-none absolute right-[12%] top-[156px] h-[236px] w-[236px] -translate-y-[8%] rounded-full md:right-[16%] md:top-[196px] md:h-[336px] md:w-[336px]"
        style={{
          background:
            'radial-gradient(circle, rgba(255,245,194,0.88) 0%, rgba(255,213,90,0.48) 46%, rgba(229,163,43,0) 74%)',
        }}
      />

      {/* Full-width perspective-tapered cinema auditorium seat silhouettes */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 180"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full md:h-40"
      >
        <defs>
          <linearGradient id="hallFloorFade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0b0b0b" stopOpacity="0" />
            <stop offset="52%" stopColor="#0b0b0b" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#0b0b0b" stopOpacity="0.95" />
          </linearGradient>
        </defs>
        <rect x="0" y="38" width="1440" height="142" fill="url(#hallFloorFade)" />
        <g fill="#0b0b0b" fillOpacity="0.34">
          {Array.from({ length: 30 }).map((_, idx) => {
            const x = 14 + idx * 48
            const curve = Math.abs(idx - 14.5) * 0.7
            const y = 112 + curve
            return (
              <path
                key={`tier3-${idx}`}
                d={`M${x} 180 V${y + 8} Q${x} ${y} ${x + 8} ${y} H${x + 28} Q${x + 36} ${y} ${x + 36} ${y + 8} V180 Z`}
              />
            )
          })}
        </g>
        <g fill="#0b0b0b" fillOpacity="0.58">
          {Array.from({ length: 24 }).map((_, idx) => {
            if (idx === 11 || idx === 12) return null
            const x = 8 + idx * 60
            const curve = Math.abs(idx - 11.5) * 1.05
            const y = 122 + curve
            return (
              <path
                key={`tier2-${idx}`}
                d={`M${x} 180 V${y + 18} Q${x} ${y + 10} ${x + 7} ${y + 9} L${x + 11} ${y + 2} Q${x + 24} ${y - 2} ${x + 37} ${y + 2} L${x + 41} ${y + 9} Q${x + 48} ${y + 10} ${x + 48} ${y + 18} V180 Z`}
              />
            )
          })}
        </g>
        <g fill="#0b0b0b" fillOpacity="0.88">
          {Array.from({ length: 18 }).map((_, idx) => {
            if (idx === 8) return null
            const x = -6 + idx * 82
            const curve = Math.abs(idx - 8.5) * 1.4
            const y = 136 + curve
            return (
              <path
                key={`tier1-${idx}`}
                d={`M${x} 180 V${y + 18} Q${x + 2} ${y + 8} ${x + 12} ${y + 7} L${x + 17} ${y} Q${x + 35} ${y - 4} ${x + 53} ${y} L${x + 58} ${y + 7} Q${x + 68} ${y + 8} ${x + 70} ${y + 18} V180 Z`}
              />
            )
          })}
        </g>
      </svg>

      {/* Main Opening Stage (visual container preserved intact) */}
      <div className="relative z-10 mx-auto max-w-[1380px] px-5 pb-9 pt-4 md:px-10 md:pb-12 md:pt-8">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-6">
            <ApertureReveal delay={0.04}>
              <h1 className="font-display max-w-[11ch] text-[clamp(3.35rem,7.2vw,5.75rem)] font-extrabold uppercase leading-[0.88] tracking-[-0.03em] text-[#0b0b0b]">
                Lihat dari Kursimu Dulu
              </h1>
            </ApertureReveal>
            <Reveal immediate delay={0.12} y={12}>
              <p className="mt-5 max-w-[46ch] text-base font-medium leading-relaxed text-[#141008] md:text-lg">
                Periksa sudut pandang layar 3D dan skor kenyamanan kursi sebelum
                kamu mengunci tiket. Pilih film di bawah untuk melihat jadwal
                per lokasi bioskop.
              </p>
            </Reveal>
            <Reveal
              immediate
              delay={0.18}
              y={10}
              className="mt-7 flex flex-wrap items-center gap-3"
            >
              {primaryFeatured ? (
                <button
                  id="hero-primary-cta"
                  type="button"
                  onClick={() =>
                    onOpenSeatSelection(
                      primaryFeatured.movie,
                      primaryFeatured.showtime,
                    )
                  }
                  className="group inline-flex min-h-12 items-center justify-between gap-4 bg-[#0b0b0b] px-6 py-3.5 text-sm font-bold uppercase tracking-[0.07em] text-[#ffd55a] transition-colors duration-150 hover:bg-[#1f1a11]"
                >
                  <span>Pilih Kursi 3D</span>
                  <ArrowRightIcon />
                </button>
              ) : (
                <a
                  id="hero-primary-cta"
                  href="#sedang-tayang"
                  className="group inline-flex min-h-12 items-center justify-between gap-4 bg-[#0b0b0b] px-6 py-3.5 text-sm font-bold uppercase tracking-[0.07em] text-[#ffd55a] transition-colors duration-150 hover:bg-[#1f1a11]"
                >
                  <span>Pilih Kursi 3D</span>
                  <ArrowRightIcon />
                </a>
              )}
              <a
                href="#sedang-tayang"
                className="group inline-flex min-h-12 items-center justify-between gap-3 border-[1.5px] border-[#0b0b0b] bg-transparent px-6 py-3.5 text-sm font-bold uppercase tracking-[0.07em] text-[#0b0b0b] transition-colors duration-150 hover:bg-[#0b0b0b]/12"
              >
                <span>Jelajahi Jadwal</span>
                <ArrowRightIcon />
              </a>
            </Reveal>
          </div>

          {/* 3D Animated Nontonin Emblem Stage */}
          <div className="flex items-center justify-center lg:col-span-6">
            <HeroLogo3D />
          </div>
        </div>
      </div>
    </section>
  )
}
