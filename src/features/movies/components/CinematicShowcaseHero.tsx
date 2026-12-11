import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { getTmdbImageUrl } from '@/lib/tmdb'
import type { StudioFilter } from '@/features/movies/store/useCatalogStore'
import { useNavigationStore } from '@/stores/useNavigationStore'
import type { ShowtimeItem } from '@/types/cinema'
import { BTN_AMBER, BTN_DARK } from '@/components/ui/buttonStyles'
import { TMDB_GENRE_ID_MAP, type TmdbMovieSummary } from '@/types/tmdb'

export interface ShowcaseMovieEntry {
  movie: TmdbMovieSummary
  showtimes: ShowtimeItem[]
}

interface CinematicShowcaseHeroProps {
  entries: ShowcaseMovieEntry[]
  totalBeforeFilter: number
  studioFilter: StudioFilter
  searchQuery: string
  isLoading: boolean
  errorMessage: string | null
  onResetFilters: () => void
  onRetry: () => void
  onOpenMovieDetail: (movie: TmdbMovieSummary) => void
  onPickShowtime: (movie: TmdbMovieSummary, showtime: ShowtimeItem) => void
}

const CINEMA_EASE = [0.22, 1, 0.36, 1] as const
const CINEMA_EXIT = [0.4, 0, 0.2, 1] as const

function padTwo(num: number): string {
  return String(num).padStart(2, '0')
}

function getGenreLabels(genreIds: number[]): string[] {
  return genreIds
    .map((id) => TMDB_GENRE_ID_MAP[id])
    .filter((name): name is string => Boolean(name))
    .slice(0, 3)
}

function StarRating({ voteAverage }: { voteAverage: number }) {
  const starsOutOfFive = Math.max(0, Math.min(5, voteAverage / 2))
  const fullStars = Math.round(starsOutOfFive)

  return (
    <div
      className="inline-flex items-center gap-1"
      aria-label={`Rating ${voteAverage.toFixed(1)} dari 10`}
    >
      {Array.from({ length: 5 }).map((_, i) => (
        <svg
          key={i}
          aria-hidden="true"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill={i < fullStars ? '#ffc24a' : 'none'}
          stroke="#ffc24a"
          strokeWidth="1.8"
          className={i < fullStars ? 'opacity-100' : 'opacity-40'}
        >
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      ))}
      <span className="tabular ml-1.5 text-xs font-bold text-[#f4efe4]">
        {voteAverage.toFixed(1)}
      </span>
    </div>
  )
}

const posterCardVariants = {
  enter: (dir: number) => ({
    opacity: 0,
    x: dir > 0 ? 72 : -72,
    scale: 0.96,
  }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir > 0 ? -72 : 72,
    scale: 0.96,
  }),
}

export function CinematicShowcaseHero({
  entries,
  totalBeforeFilter,
  studioFilter,
  searchQuery,
  isLoading,
  errorMessage,
  onResetFilters,
  onRetry,
  onOpenMovieDetail,
  onPickShowtime,
}: CinematicShowcaseHeroProps) {
  const activeHeroMovieId = useNavigationStore((s) => s.activeHeroMovieId)
  const setActiveHeroMovieId = useNavigationStore((s) => s.setActiveHeroMovieId)

  const initialIdx = useMemo(() => {
    if (!activeHeroMovieId || entries.length === 0) return 0
    const found = entries.findIndex((e) => e.movie.id === activeHeroMovieId)
    return found >= 0 ? found : 0
  }, [activeHeroMovieId, entries])

  const [activeIdx, setActiveIdx] = useState(initialIdx)
  const [direction, setDirection] = useState<1 | -1>(1)
  const [hasSwitchedSlide, setHasSwitchedSlide] = useState(false)
  const [isTransitioningToDetail, setIsTransitioningToDetail] = useState(false)
  const detailTimerRef = useRef<number | null>(null)
  const reduced = useReducedMotion()

  const hasActiveFilter =
    studioFilter !== 'ALL' || searchQuery.trim().length > 0

  useEffect(() => {
    setActiveIdx(initialIdx)
  }, [initialIdx])

  useEffect(() => {
    setActiveIdx(0)
  }, [studioFilter, searchQuery])

  useEffect(() => {
    return () => {
      if (detailTimerRef.current !== null) {
        window.clearTimeout(detailTimerRef.current)
      }
    }
  }, [])

  const safeIdx = entries.length > 0 ? activeIdx % entries.length : 0
  const activeEntry = entries[safeIdx] ?? null
  const activeShowtime = activeEntry?.showtimes[0] ?? null

  // Keep store synced so returning from Detail restores the exact same movie & backdrop
  useEffect(() => {
    if (activeEntry) {
      setActiveHeroMovieId(activeEntry.movie.id)
    }
  }, [activeEntry, setActiveHeroMovieId])

  // Preload only the next slide after LCP settles so it never competes with initial load
  useEffect(() => {
    if (entries.length <= 1) return
    const nextIdx = (safeIdx + 1) % entries.length
    const timer = window.setTimeout(() => {
      const m = entries[nextIdx]?.movie
      const size = window.innerWidth < 768 ? 'w780' : 'w1280'
      const url = getTmdbImageUrl(m?.backdrop_path ?? m?.poster_path, size)
      if (url) {
        const img = new Image()
        img.src = url
      }
    }, 2500)
    return () => window.clearTimeout(timer)
  }, [entries, safeIdx])

  const availableFormats = useMemo(() => {
    if (!activeEntry) return []
    return Array.from(new Set(activeEntry.showtimes.map((s) => s.studioType)))
  }, [activeEntry])

  const queueCards = useMemo(() => {
    if (entries.length <= 1) return []
    const count = Math.min(4, entries.length - 1)
    const items: { entry: ShowcaseMovieEntry; index: number }[] = []
    for (let offset = 1; offset <= count; offset += 1) {
      const idx = (safeIdx + offset) % entries.length
      items.push({ entry: entries[idx], index: idx })
    }
    return items
  }, [entries, safeIdx])

  const handleNext = () => {
    if (entries.length <= 1 || isTransitioningToDetail) return
    setHasSwitchedSlide(true)
    setDirection(1)
    setActiveIdx((prev) => (prev + 1) % entries.length)
  }

  const handlePrev = () => {
    if (entries.length <= 1 || isTransitioningToDetail) return
    setHasSwitchedSlide(true)
    setDirection(-1)
    setActiveIdx((prev) => (prev - 1 + entries.length) % entries.length)
  }

  const handleSelectMovieIndex = (targetIdx: number) => {
    if (targetIdx === safeIdx || isTransitioningToDetail) return
    setHasSwitchedSlide(true)
    const forwardDist = (targetIdx - safeIdx + entries.length) % entries.length
    const backwardDist = (safeIdx - targetIdx + entries.length) % entries.length
    setDirection(forwardDist <= backwardDist ? 1 : -1)
    setActiveIdx(targetIdx)
  }

  // Choreographed exit into Detail Film: foreground fades/slides out while backdrop gently zooms
  const handleTriggerMovieDetail = (movie: TmdbMovieSummary) => {
    if (isTransitioningToDetail) return
    if (reduced) {
      onOpenMovieDetail(movie)
      return
    }
    setIsTransitioningToDetail(true)
    detailTimerRef.current = window.setTimeout(() => {
      onOpenMovieDetail(movie)
    }, 280)
  }

  const backdropPath =
    activeEntry?.movie.backdrop_path ?? activeEntry?.movie.poster_path
  const backdropUrl780 = getTmdbImageUrl(backdropPath, 'w780')
  const backdropUrl1280 = getTmdbImageUrl(backdropPath, 'w1280')
  const backdropSrc = backdropUrl780 ?? backdropUrl1280
  const backdropSrcSet =
    backdropUrl780 && backdropUrl1280
      ? `${backdropUrl780} 780w, ${backdropUrl1280} 1280w`
      : undefined
  const genres = activeEntry ? getGenreLabels(activeEntry.movie.genre_ids) : []

  const indexStr = padTwo(safeIdx + 1)
  const tensDigit = indexStr[0]
  const onesDigit = indexStr[1]

  return (
    <section
      id="sedang-tayang"
      aria-label="Sedang Tayang Hari Ini"
      className="relative min-h-[680px] overflow-hidden bg-[#0e0c09] pt-[84px] text-[#f4efe4] md:min-h-[760px] md:pt-[96px]"
    >
      {/* Full-bleed cross-fading TMDB backdrop (stays unbroken when entering Detail Film) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <AnimatePresence mode="sync" initial={false}>
          {backdropSrc && activeEntry && (
            <motion.img
              key={activeEntry.movie.id}
              src={backdropSrc}
              srcSet={backdropSrcSet}
              sizes="100vw"
              alt=""
              width={1280}
              height={720}
              loading="eager"
              decoding="sync"
              fetchPriority="high"
              initial={
                !hasSwitchedSlide
                  ? false
                  : reduced
                    ? { opacity: 0.78, scale: 1 }
                    : { opacity: 0, scale: 1.05 }
              }
              animate={{
                opacity: isTransitioningToDetail ? 0.8 : 0.72,
                scale: isTransitioningToDetail ? 1.04 : 1,
              }}
              exit={
                reduced
                  ? { opacity: 0, transition: { duration: 0.1 } }
                  : {
                    opacity: 0,
                    transition: { duration: 0.55, ease: CINEMA_EXIT },
                  }
              }
              transition={{
                duration: reduced ? 0.12 : isTransitioningToDetail ? 0.38 : 0.75,
                ease: CINEMA_EASE,
              }}
              className="absolute inset-0 h-full w-full object-cover object-center will-change-transform"
            />
          )}
        </AnimatePresence>

        {/* Cinematic dark gradient vignettes that open smoothly as Detail Film enters */}
        <motion.div
          animate={{ opacity: isTransitioningToDetail ? 0.72 : 1 }}
          transition={{ duration: reduced ? 0.08 : 0.32, ease: CINEMA_EASE }}
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(12,10,8,0.94) 0%, rgba(12,10,8,0.78) 38%, rgba(12,10,8,0.42) 68%, rgba(12,10,8,0.68) 100%)',
          }}
        />
        <div
          className="absolute inset-x-0 top-0 h-28"
          style={{
            background:
              'linear-gradient(180deg, rgba(12,10,8,0.40) 0%, rgba(12,10,8,0) 100%)',
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-36"
          style={{
            background:
              'linear-gradient(0deg, #12100c 0%, rgba(18,16,12,0.55) 55%, rgba(18,16,12,0) 100%)',
          }}
        />
      </div>

      {/* Main Content Container */}
      <div className="relative z-10 mx-auto flex min-h-[600px] max-w-[1380px] flex-col justify-between px-5 pb-12 pt-6 md:min-h-[660px] md:px-10 md:pb-14 md:pt-10">
        {/* Loading State */}
        {isLoading && entries.length === 0 && (
          <div
            role="status"
            aria-live="polite"
            className="grid flex-1 grid-cols-1 items-center gap-10 lg:grid-cols-12"
          >
            <div className="space-y-5 lg:col-span-5">
              <div className="h-4 w-44 bg-[#262015]" />
              <div className="h-20 w-4/5 bg-[#262015]" />
              <div className="h-4 w-64 bg-[#262015]" />
              <div className="flex gap-3 pt-2">
                <div className="h-12 w-40 bg-[#ffc24a]/40" />
                <div className="h-12 w-32 bg-[#262015]" />
              </div>
              <p className="text-xs text-[#c2b8a3]">
                Memuat daftar film sedang tayang dari TMDB Indonesia...
              </p>
            </div>
            <div className="grid grid-cols-3 gap-4 lg:col-span-7">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={`hero-sk-${idx}`}
                  className="aspect-[2/3] w-full border border-[#2c2417] bg-[#1b1812]/80"
                />
              ))}
            </div>
          </div>
        )}

        {/* Error State */}
        {!isLoading && errorMessage && entries.length === 0 && (
          <div
            role="alert"
            className="my-auto max-w-xl border border-[#9a6a12] bg-[#1b1812]/95 p-6 md:p-8"
          >
            <h1 className="font-display text-3xl font-extrabold uppercase text-[#ffc24a]">
              Gagal Memuat Daftar Sedang Tayang
            </h1>
            <p className="mt-2 text-sm text-[#f4efe4]">{errorMessage}</p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-5 inline-flex min-h-11 items-center bg-[#ffc24a] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-[#0b0b0b] hover:bg-[#ffd55a]"
            >
              Muat Ulang Katalog
            </button>
          </div>
        )}

        {/* Empty Filter State */}
        {!isLoading && !errorMessage && entries.length === 0 && (
          <div className="my-auto max-w-xl border border-[#332b1c] bg-[#1b1812]/95 p-7">
            <h1 className="font-display text-3xl font-extrabold uppercase text-[#f4efe4]">
              Tidak Ada Film yang Cocok
            </h1>
            <p className="mt-2 text-sm text-[#c2b8a3]">
              {searchQuery.trim()
                ? `Judul "${searchQuery.trim()}" tidak ditemukan pada filter studio ${studioFilter === 'ALL' ? 'Semua Studio' : studioFilter}.`
                : `Belum ada tayangan aktif pada filter studio ${studioFilter}.`}
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-5 inline-flex min-h-11 items-center bg-[#ffc24a] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-[#0b0b0b] hover:bg-[#ffd55a]"
            >
              Tampilkan Semua Film
            </button>
          </div>
        )}

        {/* Active Cinematic Showcase */}
        {activeEntry && (
          <div className="grid flex-1 grid-cols-1 items-end gap-10 lg:grid-cols-12 lg:gap-8">
            {/* LEFT: Active Movie Spotlight, Split-Digit Counter & Actions */}
            <motion.div
              initial={false}
              animate={
                isTransitioningToDetail
                  ? { opacity: 0, x: -28 }
                  : { opacity: 1, x: 0 }
              }
              transition={{
                duration: reduced ? 0.08 : isTransitioningToDetail ? 0.26 : 0.48,
                ease: isTransitioningToDetail ? CINEMA_EXIT : CINEMA_EASE,
              }}
              className="flex flex-col justify-between gap-6 lg:col-span-5 lg:pb-2"
            >
              {/* Top Status Row */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full bg-[#ffc24a]"
                  />
                  <span className="text-sm font-semibold tracking-[0.04em] text-[#f4efe4]">
                    Sedang Tayang Hari Ini
                  </span>
                </div>

                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="border border-[#ffc24a]/60 bg-[#12100c]/80 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.06em] text-[#ffd55a] hover:bg-[#ffc24a] hover:text-[#0b0b0b]"
                  >
                    Filter ({entries.length}/{totalBeforeFilter}) · Reset
                  </button>
                )}
              </div>

              {/* Mechanical Split-Digit Counter (0 stays steady while ones digit rolls) + Masked Title */}
              <div>
                <div className="flex items-start gap-4 sm:gap-5">
                  <div
                    aria-hidden="true"
                    className="font-display tabular flex shrink-0 select-none text-[clamp(4.4rem,7vw,6.2rem)] font-bold leading-[0.84] tracking-[-0.04em] text-[#f4efe4]"
                  >
                    {/* Tens digit: only rolls when tens changes (09 -> 10) */}
                    <span className="relative inline-block overflow-hidden py-1">
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.span
                          key={`tens-${tensDigit}`}
                          initial={
                            reduced
                              ? { opacity: 0.9 }
                              : { opacity: 0, y: direction > 0 ? 36 : -36 }
                          }
                          animate={{ opacity: 1, y: 0 }}
                          exit={
                            reduced
                              ? { opacity: 0 }
                              : {
                                opacity: 0,
                                y: direction > 0 ? -36 : 36,
                                transition: {
                                  duration: 0.2,
                                  ease: CINEMA_EXIT,
                                },
                              }
                          }
                          transition={{
                            duration: reduced ? 0.08 : 0.42,
                            ease: CINEMA_EASE,
                          }}
                          className="inline-block"
                        >
                          {tensDigit}
                        </motion.span>
                      </AnimatePresence>
                    </span>

                    {/* Ones digit: rolls smoothly on every slide change */}
                    <span className="relative inline-block overflow-hidden py-1">
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.span
                          key={`ones-${safeIdx}-${onesDigit}`}
                          initial={
                            reduced
                              ? { opacity: 0.9 }
                              : { opacity: 0, y: direction > 0 ? 44 : -44 }
                          }
                          animate={{ opacity: 1, y: 0 }}
                          exit={
                            reduced
                              ? { opacity: 0 }
                              : {
                                opacity: 0,
                                y: direction > 0 ? -44 : 44,
                                transition: {
                                  duration: 0.2,
                                  ease: CINEMA_EXIT,
                                },
                              }
                          }
                          transition={{
                            duration: reduced ? 0.08 : 0.44,
                            ease: CINEMA_EASE,
                          }}
                          className="inline-block"
                        >
                          {onesDigit}
                        </motion.span>
                      </AnimatePresence>
                    </span>
                  </div>

                  {/* Masked Movie Title & Genres */}
                  <div className="min-w-0 flex-1 overflow-hidden pt-1">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.div
                        key={activeEntry.movie.id}
                        initial={
                          reduced
                            ? { opacity: 0.9 }
                            : { opacity: 0, y: direction > 0 ? 24 : -24 }
                        }
                        animate={{ opacity: 1, y: 0 }}
                        exit={
                          reduced
                            ? { opacity: 0 }
                            : {
                              opacity: 0,
                              y: direction > 0 ? -20 : 20,
                              transition: {
                                duration: 0.2,
                                ease: CINEMA_EXIT,
                              },
                            }
                        }
                        transition={{
                          duration: reduced ? 0.1 : 0.46,
                          ease: CINEMA_EASE,
                        }}
                      >
                        <h1 className="font-display line-clamp-3 text-[clamp(2.1rem,3.4vw,3.3rem)] font-extrabold uppercase leading-[0.98] tracking-[-0.015em] text-[#f4efe4]">
                          {activeEntry.movie.title}
                        </h1>
                        {genres.length > 0 && (
                          <p className="mt-2 text-xs text-[#d7cfbf]">
                            <span className="font-semibold text-[#c2b8a3]">
                              Genre:{' '}
                            </span>
                            {genres.join(', ')}
                          </p>
                        )}
                      </motion.div>
                    </AnimatePresence>
                  </div>
                </div>

                {/* Rating + Studio Format Badges */}
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={`meta-${activeEntry.movie.id}`}
                    initial={reduced ? { opacity: 0.9 } : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={
                      reduced
                        ? { opacity: 0 }
                        : {
                          opacity: 0,
                          y: -8,
                          transition: { duration: 0.16, ease: CINEMA_EXIT },
                        }
                    }
                    transition={{
                      duration: reduced ? 0.08 : 0.38,
                      delay: reduced ? 0 : 0.05,
                      ease: CINEMA_EASE,
                    }}
                    className="mt-4 flex flex-wrap items-center gap-3"
                  >
                    <StarRating voteAverage={activeEntry.movie.vote_average} />
                    <div className="flex flex-wrap items-center gap-1.5">
                      {availableFormats.map((fmt) => (
                        <span
                          key={fmt}
                          className="border border-[#f4efe4]/30 bg-[#12100c]/60 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#f4efe4]"
                        >
                          {fmt}
                        </span>
                      ))}
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Primary CTA (Pesan Kursi) + Secondary CTA (Detail Film) */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {activeShowtime && (
                  <button
                    id="hero-primary-cta"
                    type="button"
                    onClick={() =>
                      onPickShowtime(activeEntry.movie, activeShowtime)
                    }
                    className={`${BTN_AMBER} inline-flex min-h-11 items-center justify-center px-6 py-2.5 text-xs font-bold uppercase tracking-[0.08em]`}
                  >
                    <span className="relative z-[1] inline-flex items-center gap-2.5">
                      <svg
                        aria-hidden="true"
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                      >
                        <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
                        <path d="M13 5v2" />
                        <path d="M13 17v2" />
                        <path d="M13 11v2" />
                      </svg>
                      <span>Pesan Kursi</span>
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleTriggerMovieDetail(activeEntry.movie)}
                  className={`${BTN_DARK} inline-flex min-h-11 items-center justify-center border-[#f4efe4]/35 bg-[#12100c]/65 px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em]`}
                >
                  <span className="relative z-[1] inline-flex items-center gap-2">
                    <span>Detail Film</span>
                    <svg
                      aria-hidden="true"
                      width="13"
                      height="13"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                    >
                      <polygon points="5 3 13 8 5 13 5 3" />
                    </svg>
                  </span>
                </button>
              </div>
            </motion.div>

            {/* RIGHT: Smooth Horizontal Numbered Poster Reel + Circular Prev/Next Controls */}
            <motion.div
              initial={false}
              animate={
                isTransitioningToDetail
                  ? { opacity: 0, x: 56 }
                  : { opacity: 1, x: 0 }
              }
              transition={{
                duration: reduced ? 0.08 : isTransitioningToDetail ? 0.26 : 0.52,
                ease: isTransitioningToDetail ? CINEMA_EXIT : CINEMA_EASE,
              }}
              className="flex flex-col gap-5 lg:col-span-7"
            >
              <div className="flex items-center justify-between gap-4 border-b border-[#f4efe4]/18 pb-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#d7cfbf]">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-[#ffc24a]"
                  />
                  <span>Berikutnya di Layar</span>
                </div>
                <span className="tabular text-xs font-bold tracking-[0.08em] text-[#c2b8a3]">
                  {padTwo(safeIdx + 1)} / {padTwo(entries.length)}
                </span>
              </div>

              {/* Smooth Horizontal Sliding Poster Deck */}
              <div className="overflow-hidden py-0.5">
                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
                  <AnimatePresence
                    mode="popLayout"
                    initial={false}
                    custom={direction}
                  >
                    {queueCards.map(({ entry, index }) => {
                      const posterUrl185 = getTmdbImageUrl(
                        entry.movie.poster_path,
                        'w185',
                      )
                      const posterUrl342 = getTmdbImageUrl(
                        entry.movie.poster_path,
                        'w342',
                      )
                      const posterUrl = posterUrl185 ?? posterUrl342
                      const posterSrcSet =
                        posterUrl185 && posterUrl342
                          ? `${posterUrl185} 185w, ${posterUrl342} 342w`
                          : undefined
                      return (
                        <motion.button
                          key={entry.movie.id}
                          layout={reduced ? false : 'position'}
                          custom={direction}
                          variants={reduced ? undefined : posterCardVariants}
                          initial="enter"
                          animate="center"
                          exit="exit"
                          transition={{
                            layout: {
                              duration: reduced ? 0.08 : 0.5,
                              ease: CINEMA_EASE,
                            },
                            duration: reduced ? 0.08 : 0.46,
                            ease: CINEMA_EASE,
                          }}
                          type="button"
                          onClick={() => handleSelectMovieIndex(index)}
                          aria-label={`Pilih film ${padTwo(index + 1)} ${entry.movie.title}`}
                          className="group flex flex-col text-left will-change-transform"
                        >
                          <span className="tabular mb-1.5 text-xs font-bold tracking-[0.08em] text-[#d7cfbf] transition-colors group-hover:text-[#ffc24a]">
                            {padTwo(index + 1)}
                          </span>
                          <div className="relative aspect-[2/3] w-full overflow-hidden border border-[#f4efe4]/22 bg-[#1b1812] transition-colors duration-200 group-hover:border-[#ffc24a]">
                            {posterUrl ? (
                              <img
                                src={posterUrl}
                                srcSet={posterSrcSet}
                                sizes="(max-width: 640px) 44vw, 180px"
                                alt={`Poster ${entry.movie.title}`}
                                width={185}
                                height={278}
                                loading="lazy"
                                decoding="async"
                                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center p-3 text-center text-xs text-[#c2b8a3]">
                                {entry.movie.title}
                              </div>
                            )}
                            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0b0a08]/92 via-[#0b0a08]/45 to-transparent p-2.5 opacity-95">
                              <div className="line-clamp-1 font-display text-base font-bold uppercase leading-tight text-[#f4efe4] group-hover:text-[#ffd55a]">
                                {entry.movie.title}
                              </div>
                            </div>
                          </div>
                        </motion.button>
                      )
                    })}
                  </AnimatePresence>
                </div>
              </div>

              {/* Circular Prev / Next Carousel Navigation + Smooth Progress Track */}
              <div className="flex items-center justify-between gap-4 pt-1">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handlePrev}
                    disabled={entries.length <= 1 || isTransitioningToDetail}
                    aria-label="Film sebelumnya"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#f4efe4]/35 bg-[#12100c]/70 text-[#f4efe4] transition-colors duration-150 hover:border-[#ffc24a] hover:bg-[#ffc24a] hover:text-[#0b0b0b] disabled:opacity-35"
                  >
                    <svg
                      aria-hidden="true"
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M10 3.5L5.5 8l4.5 4.5" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    onClick={handleNext}
                    disabled={entries.length <= 1 || isTransitioningToDetail}
                    aria-label="Film berikutnya"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#f4efe4]/35 bg-[#12100c]/70 text-[#f4efe4] transition-colors duration-150 hover:border-[#ffc24a] hover:bg-[#ffc24a] hover:text-[#0b0b0b] disabled:opacity-35"
                  >
                    <svg
                      aria-hidden="true"
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M6 3.5L10.5 8 6 12.5" />
                    </svg>
                  </button>
                </div>

                <div
                  aria-hidden="true"
                  className="hidden h-[2px] flex-1 overflow-hidden bg-[#f4efe4]/18 sm:block"
                >
                  <motion.div
                    className="h-full bg-[#ffc24a]"
                    animate={{
                      width: `${((safeIdx + 1) / Math.max(1, entries.length)) * 100}%`,
                    }}
                    transition={{
                      duration: reduced ? 0.08 : 0.45,
                      ease: CINEMA_EASE,
                    }}
                  />
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </div>
    </section>
  )
}
