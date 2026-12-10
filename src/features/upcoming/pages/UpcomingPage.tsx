import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Reveal, RevealItem } from '@/components/motion/Reveal'
import { SearchableDropdown } from '@/components/SearchableDropdown'
import { BTN_ACTIVE_GOLD, BTN_AMBER, BTN_DARK } from '@/components/ui/buttonStyles'
import {
  BOOKMARK_UPDATED_EVENT,
  readBookmarkedIds,
  writeBookmarkedIds,
} from '@/lib/bookmarks'
import { getTmdbImageUrl } from '@/lib/tmdb'
import { useAuthStore } from '@/stores/useAuthStore'
import { TMDB_GENRE_ID_MAP, type TmdbMovieSummary } from '@/types/tmdb'

interface UpcomingPageProps {
  movies: TmdbMovieSummary[]
  isLoading: boolean
  errorMessage: string | null
  initialReminderFilter?: ReminderFilter
  onRetry: () => void
  onOpenMovieDetail: (movie: TmdbMovieSummary) => void
  onGoHome: () => void
  onRequireLogin: () => void
}

type RatingFilter = 'ALL' | '7_PLUS' | '6_PLUS' | 'UNRATED'
type SortOption = 'RELEASE_ASC' | 'RATING_DESC' | 'POPULARITY_DESC' | 'TITLE_ASC'
type ReminderFilter = 'ALL' | 'SAVED'

const CINEMA_EASE = [0.22, 1, 0.36, 1] as const
const CINEMA_EXIT = [0.4, 0, 0.2, 1] as const

const LANGUAGE_FALLBACK: Record<string, string> = {
  id: 'Indonesia',
  en: 'Inggris',
  ja: 'Jepang',
  ko: 'Korea',
  zh: 'Mandarin',
  hi: 'Hindi',
  fr: 'Prancis',
  es: 'Spanyol',
  de: 'Jerman',
  th: 'Thailand',
  vi: 'Vietnam',
  ta: 'Tamil',
  it: 'Italia',
}

function formatLanguageLabel(code: string): string {
  const normalized = code.trim().toLowerCase()
  if (!normalized) return 'Lainnya'
  if (LANGUAGE_FALLBACK[normalized]) return LANGUAGE_FALLBACK[normalized]
  try {
    const formatter = new Intl.DisplayNames(['id-ID'], { type: 'language' })
    const resolved = formatter.of(normalized)
    if (resolved) {
      return resolved.charAt(0).toUpperCase() + resolved.slice(1)
    }
  } catch {
    // Fallback to uppercase ISO code
  }
  return normalized.toUpperCase()
}

function formatIndonesianDate(isoDate: string): string {
  if (!isoDate) return 'Tanggal menyusul'
  const parsed = new Date(`${isoDate}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return isoDate
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed)
}

function formatMonthKeyLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-')
  const parsed = new Date(Number(year), Number(month) - 1, 1)
  if (Number.isNaN(parsed.getTime())) return monthKey
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(parsed)
}

export function UpcomingPage({
  movies,
  isLoading,
  errorMessage,
  initialReminderFilter = 'ALL',
  onRetry,
  onOpenMovieDetail,
  onGoHome,
  onRequireLogin,
}: UpcomingPageProps) {
  const reduced = Boolean(useReducedMotion())
  const authUserId = useAuthStore((s) => s.user?.id ?? null)
  const shelfRef = useRef<HTMLDivElement | null>(null)

  const [heroIndex, setHeroIndex] = useState(0)
  const [heroDirection, setHeroDirection] = useState<1 | -1>(1)
  const [selectedGenreId, setSelectedGenreId] = useState<string>('ALL')
  const [selectedLanguage, setSelectedLanguage] = useState<string>('ALL')
  const [selectedRating, setSelectedRating] = useState<RatingFilter>('ALL')
  const [selectedMonth, setSelectedMonth] = useState<string>('ALL')
  const [selectedSort, setSelectedSort] = useState<SortOption>('RELEASE_ASC')
  const [reminderFilter, setReminderFilter] = useState<ReminderFilter>(
    initialReminderFilter,
  )
  const [savedIds, setSavedIds] = useState<number[]>(() =>
    readBookmarkedIds(authUserId),
  )

  useEffect(() => {
    setReminderFilter(initialReminderFilter)
  }, [initialReminderFilter])

  useEffect(() => {
    const sync = () => setSavedIds(readBookmarkedIds(authUserId))
    sync()
    window.addEventListener(BOOKMARK_UPDATED_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(BOOKMARK_UPDATED_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [authUserId])

  const toggleReminder = (movieId: number) => {
    if (!authUserId) {
      onRequireLogin()
      return
    }
    const next = savedIds.includes(movieId)
      ? savedIds.filter((id) => id !== movieId)
      : [...savedIds, movieId]
    setSavedIds(next)
    writeBookmarkedIds(next, authUserId)
  }

  const baseSortedMovies = useMemo(() => {
    return [...movies].sort((a, b) => {
      if (!a.release_date) return 1
      if (!b.release_date) return -1
      return a.release_date.localeCompare(b.release_date)
    })
  }, [movies])

  // Featured hero slides: prefer films with widescreen backdrops
  const heroSlides = useMemo(() => {
    const withBackdrop = baseSortedMovies.filter((m) => Boolean(m.backdrop_path))
    const pool = withBackdrop.length > 0 ? withBackdrop : baseSortedMovies
    return pool.slice(0, 5)
  }, [baseSortedMovies])

  const safeHeroIndex =
    heroSlides.length > 0 ? heroIndex % heroSlides.length : 0
  const activeHeroMovie = heroSlides[safeHeroIndex] ?? null

  const goHeroSlide = (nextIdx: number, explicitDir?: 1 | -1) => {
    if (heroSlides.length <= 1) return
    const normalized =
      ((nextIdx % heroSlides.length) + heroSlides.length) % heroSlides.length
    if (normalized === safeHeroIndex) return
    const dir: 1 | -1 =
      explicitDir ?? (normalized > safeHeroIndex ? 1 : -1)
    setHeroDirection(dir)
    setHeroIndex(normalized)
  }

  const availableGenres = useMemo(() => {
    const counts = new Map<number, number>()
    for (const movie of baseSortedMovies) {
      for (const gid of movie.genre_ids) {
        if (TMDB_GENRE_ID_MAP[gid]) {
          counts.set(gid, (counts.get(gid) ?? 0) + 1)
        }
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => {
        if (b[1] !== a[1]) return b[1] - a[1]
        return TMDB_GENRE_ID_MAP[a[0]].localeCompare(
          TMDB_GENRE_ID_MAP[b[0]],
          'id-ID',
        )
      })
      .map(([id, count]) => ({
        id,
        name: TMDB_GENRE_ID_MAP[id],
        count,
      }))
  }, [baseSortedMovies])

  const availableLanguages = useMemo(() => {
    const counts = new Map<string, number>()
    for (const movie of baseSortedMovies) {
      const lang = (movie.original_language || '').trim().toLowerCase()
      if (!lang) continue
      counts.set(lang, (counts.get(lang) ?? 0) + 1)
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([code, count]) => ({
        code,
        label: formatLanguageLabel(code),
        count,
      }))
  }, [baseSortedMovies])

  const availableMonths = useMemo(() => {
    const counts = new Map<string, number>()
    for (const movie of baseSortedMovies) {
      if (!movie.release_date || movie.release_date.length < 7) continue
      const key = movie.release_date.slice(0, 7)
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    return Array.from(counts.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([key, count]) => ({
        key,
        label: formatMonthKeyLabel(key),
        count,
      }))
  }, [baseSortedMovies])

  const filteredMovies = useMemo(() => {
    const list = baseSortedMovies.filter((movie) => {
      if (reminderFilter === 'SAVED' && !savedIds.includes(movie.id)) {
        return false
      }
      if (
        selectedGenreId !== 'ALL' &&
        !movie.genre_ids.includes(Number(selectedGenreId))
      ) {
        return false
      }
      if (
        selectedLanguage !== 'ALL' &&
        (movie.original_language || '').toLowerCase() !== selectedLanguage
      ) {
        return false
      }
      if (selectedRating === '7_PLUS' && movie.vote_average < 7) {
        return false
      }
      if (selectedRating === '6_PLUS' && movie.vote_average < 6) {
        return false
      }
      if (selectedRating === 'UNRATED' && movie.vote_average > 0) {
        return false
      }
      if (
        selectedMonth !== 'ALL' &&
        !movie.release_date.startsWith(selectedMonth)
      ) {
        return false
      }
      return true
    })

    if (selectedSort === 'RATING_DESC') {
      return [...list].sort((a, b) => b.vote_average - a.vote_average)
    }
    if (selectedSort === 'POPULARITY_DESC') {
      return [...list].sort((a, b) => b.popularity - a.popularity)
    }
    if (selectedSort === 'TITLE_ASC') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title, 'id-ID'))
    }
    return list
  }, [
    baseSortedMovies,
    selectedGenreId,
    selectedLanguage,
    selectedRating,
    selectedMonth,
    selectedSort,
    reminderFilter,
    savedIds,
  ])

  const hasActiveFilters =
    selectedGenreId !== 'ALL' ||
    selectedLanguage !== 'ALL' ||
    selectedRating !== 'ALL' ||
    selectedMonth !== 'ALL' ||
    selectedSort !== 'RELEASE_ASC' ||
    reminderFilter !== 'ALL'

  const resetAllFilters = () => {
    setSelectedGenreId('ALL')
    setSelectedLanguage('ALL')
    setSelectedRating('ALL')
    setSelectedMonth('ALL')
    setSelectedSort('RELEASE_ASC')
    setReminderFilter('ALL')
  }

  const scrollShelf = (direction: -1 | 1) => {
    const el = shelfRef.current
    if (!el) return
    el.scrollBy({
      left: direction * Math.max(320, el.clientWidth * 0.78),
      behavior: reduced ? 'auto' : 'smooth',
    })
  }

  const renderPosterCard = (movie: TmdbMovieSummary, idx: number, compact = false) => {
    const posterUrl = getTmdbImageUrl(movie.poster_path, 'w342')
    const isSaved = savedIds.includes(movie.id)
    return (
      <RevealItem
        key={movie.id}
        index={idx}
        className={compact ? 'w-[170px] shrink-0 sm:w-[192px] lg:w-[208px]' : 'h-full'}
      >
        <article className="group flex h-full flex-col">
          <div className="relative aspect-[2/3] w-full overflow-hidden border border-[#2d2518] bg-[#1b1812] transition-colors duration-200 group-hover:border-[#ffc24a]">
            <button
              type="button"
              onClick={() => onOpenMovieDetail(movie)}
              aria-label={`Buka detail ${movie.title}`}
              className="block h-full w-full text-left"
            >
              {posterUrl ? (
                <img
                  src={posterUrl}
                  alt={`Poster ${movie.title}`}
                  width={342}
                  height={513}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center p-4 text-center text-xs text-[#c2b8a3]">
                  Poster belum tersedia
                </div>
              )}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-[linear-gradient(0deg,rgba(12,10,7,0.88)_0%,rgba(12,10,7,0)_100%)]"
              />
            </button>

            {/* Always-accessible Reminder Toggle Button */}
            <button
              type="button"
              onClick={() => toggleReminder(movie.id)}
              aria-pressed={isSaved}
              aria-label={
                !authUserId
                  ? `Masuk akun untuk bookmark ${movie.title}`
                  : isSaved
                    ? `Hapus pengingat ${movie.title}`
                    : `Simpan pengingat ${movie.title}`
              }
              title={
                !authUserId
                  ? 'Masuk akun untuk menyimpan bookmark'
                  : isSaved
                    ? 'Tersimpan di pengingat'
                    : 'Simpan pengingat'
              }
              className={`absolute right-2 top-2 inline-flex h-9 w-9 items-center justify-center rounded border transition-all duration-200 active:scale-95 ${isSaved
                ? 'border-[#ffc24a] bg-[#ffc24a] text-[#0b0b0b]'
                : 'border-[#f4efe4]/25 bg-[#12100c]/85 text-[#f4efe4] hover:border-[#ffc24a] hover:text-[#ffd55a]'
                }`}
            >
              <svg
                aria-hidden="true"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill={isSaved ? 'currentColor' : 'none'}
                stroke="currentColor"
                strokeWidth="2.1"
              >
                <path d="M6 4h12v17l-6-4-6 4V4z" />
              </svg>
            </button>

            <span className="tabular pointer-events-none absolute bottom-2 left-2 bg-[#12100c]/88 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-[#ffd55a]">
              {formatIndonesianDate(movie.release_date)}
            </span>
          </div>

          <h3 className="mt-2.5 line-clamp-1 text-center font-display text-lg font-bold uppercase leading-snug text-[#f4efe4]">
            <button
              type="button"
              onClick={() => onOpenMovieDetail(movie)}
              className="link-underline-inline text-center hover:text-[#ffc24a]"
            >
              {movie.title}
            </button>
          </h3>
        </article>
      </RevealItem>
    )
  }

  return (
    <div className="min-h-screen bg-[#12100c] text-[#f4efe4]">
      {/* ==================== BAND 1: FULL-BLEED FEATURED UPCOMING HERO ==================== */}
      <section
        aria-label="Film segera hadir unggulan"
        className="relative flex min-h-[460px] w-full flex-col justify-end overflow-hidden bg-[#12100c] pt-[84px] md:min-h-[540px]"
      >
        {isLoading && !activeHeroMovie ? (
          <div
            role="status"
            className="mx-auto flex w-full max-w-[1380px] flex-1 flex-col justify-end px-5 pb-14 md:px-10"
          >
            <div className="max-w-xl space-y-3">
              <div className="h-12 w-3/4 bg-[#262118]" />
              <div className="h-4 w-1/2 bg-[#262118]" />
              <div className="h-11 w-44 bg-[#262118]" />
            </div>
            <span className="sr-only">
              Memuat jadwal film segera hadir dari TMDB Indonesia
            </span>
          </div>
        ) : activeHeroMovie ? (
          <>
            <AnimatePresence mode="wait">
              <motion.div
                key={activeHeroMovie.id}
                initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 1.035 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={
                  reduced
                    ? { opacity: 0, transition: { duration: 0.05 } }
                    : { opacity: 0, transition: { duration: 0.22, ease: CINEMA_EXIT } }
                }
                transition={{ duration: reduced ? 0.08 : 0.52, ease: CINEMA_EASE }}
                className="pointer-events-none absolute inset-0"
              >
                {getTmdbImageUrl(
                  activeHeroMovie.backdrop_path || activeHeroMovie.poster_path,
                  'w1280',
                ) && (
                    <img
                      src={
                        getTmdbImageUrl(
                          activeHeroMovie.backdrop_path ||
                          activeHeroMovie.poster_path,
                          'w1280',
                        )!
                      }
                      alt={`Cuplikan adegan ${activeHeroMovie.title}`}
                      width={1280}
                      height={720}
                      fetchPriority="high"
                      decoding="async"
                      className="h-full w-full object-cover object-[center_24%]"
                    />
                  )}
                {/* Directional scrims ensuring >= 4.5:1 text contrast over bright backdrops */}
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(14,12,8,0.94) 0%, rgba(14,12,8,0.72) 42%, rgba(14,12,8,0.22) 78%, rgba(14,12,8,0.52) 100%)',
                  }}
                />
                <div
                  className="absolute inset-x-0 top-0 h-28"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(14,12,8,0.82) 0%, rgba(14,12,8,0) 100%)',
                  }}
                />
                <div
                  className="absolute inset-x-0 bottom-0 h-36"
                  style={{
                    background:
                      'linear-gradient(0deg, #16130e 0%, rgba(22,19,14,0.68) 48%, rgba(22,19,14,0) 100%)',
                  }}
                />
              </motion.div>
            </AnimatePresence>

            {/* Hero Foreground Content */}
            <div className="relative z-10 mx-auto flex w-full max-w-[1380px] flex-1 flex-col justify-end px-5 pb-14 pt-12 md:px-10 md:pb-16">
              <div className="max-w-xl">
                {/* Masked Directional Title Slide (aligned to CinematicShowcaseHero) */}
                <div className="overflow-hidden">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={activeHeroMovie.id}
                      initial={
                        reduced
                          ? { opacity: 0.9 }
                          : { opacity: 0, y: heroDirection > 0 ? 24 : -24 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      exit={
                        reduced
                          ? { opacity: 0 }
                          : {
                            opacity: 0,
                            y: heroDirection > 0 ? -20 : 20,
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
                      <h1 className="font-display text-4xl font-extrabold uppercase leading-[0.94] tracking-[-0.02em] text-[#f4efe4] sm:text-5xl md:text-6xl">
                        {activeHeroMovie.title}
                      </h1>
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* Staggered Metadata & Synopsis Reveal */}
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={`meta-${activeHeroMovie.id}`}
                    initial={
                      reduced
                        ? { opacity: 0.9 }
                        : { opacity: 0, y: heroDirection > 0 ? 12 : -12 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    exit={
                      reduced
                        ? { opacity: 0 }
                        : {
                          opacity: 0,
                          y: heroDirection > 0 ? -8 : 8,
                          transition: { duration: 0.16, ease: CINEMA_EXIT },
                        }
                    }
                    transition={{
                      duration: reduced ? 0.08 : 0.38,
                      delay: reduced ? 0 : 0.05,
                      ease: CINEMA_EASE,
                    }}
                  >
                    <div className="tabular mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold uppercase tracking-[0.06em] text-[#d7cfbf]">
                      <span className="text-[#ffc24a]">
                        Tayang {formatIndonesianDate(activeHeroMovie.release_date)}
                      </span>
                      {activeHeroMovie.genre_ids
                        .map((id) => TMDB_GENRE_ID_MAP[id])
                        .filter(Boolean)
                        .slice(0, 3)
                        .map((genreName) => (
                          <span key={genreName} className="text-[#c2b8a3]">
                            · {genreName}
                          </span>
                        ))}
                      {activeHeroMovie.vote_average > 0 && (
                        <span className="text-[#f4efe4]">
                          · TMDB {activeHeroMovie.vote_average.toFixed(1)}
                        </span>
                      )}
                    </div>

                    {activeHeroMovie.overview?.trim() && (
                      <p className="mt-3 line-clamp-2 max-w-[54ch] text-sm leading-relaxed text-[#d7cfbf]">
                        {activeHeroMovie.overview}
                      </p>
                    )}
                  </motion.div>
                </AnimatePresence>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenMovieDetail(activeHeroMovie)}
                    className={`${BTN_AMBER} inline-flex min-h-11 items-center px-6 py-2.5 text-xs font-bold uppercase tracking-[0.08em]`}
                  >
                    <span className="relative z-[1] inline-flex items-center gap-2">
                      <span>Lihat Detail Film</span>
                      <svg
                        aria-hidden="true"
                        width="13"
                        height="13"
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                      >
                        <path d="M6 3.5L10.5 8 6 12.5" />
                      </svg>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleReminder(activeHeroMovie.id)}
                    aria-pressed={savedIds.includes(activeHeroMovie.id)}
                    title={
                      !authUserId
                        ? 'Masuk akun untuk menyimpan pengingat'
                        : undefined
                    }
                    className={`${savedIds.includes(activeHeroMovie.id)
                        ? BTN_ACTIVE_GOLD
                        : `${BTN_DARK} bg-[#12100c]/75`
                      } inline-flex min-h-11 items-center px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em]`}
                  >
                    <span className="relative z-[1]">
                      {savedIds.includes(activeHeroMovie.id)
                        ? 'Pengingat Tersimpan'
                        : 'Simpan Pengingat'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Bottom-Center Pill & Dot Pagination Indicator (matching reference layout) */}
              {heroSlides.length > 1 && (
                <div className="mt-8 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    aria-label="Film unggulan sebelumnya"
                    onClick={() => goHeroSlide(safeHeroIndex - 1, -1)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded text-[#c2b8a3] transition-colors hover:bg-[#1b1812]/80 hover:text-[#ffc24a]"
                  >
                    <svg
                      aria-hidden="true"
                      width="14"
                      height="14"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M10 3.5L5.5 8l4.5 4.5" />
                    </svg>
                  </button>

                  <div
                    role="tablist"
                    aria-label="Pilih film unggulan"
                    className="flex items-center gap-1.5"
                  >
                    {heroSlides.map((slide, idx) => {
                      const active = idx === safeHeroIndex
                      return (
                        <button
                          key={slide.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          aria-label={`Tampilkan ${slide.title}`}
                          onClick={() => goHeroSlide(idx)}
                          className="inline-flex h-7 items-center px-0.5"
                        >
                          <span
                            className={`block h-1.5 rounded-full transition-all duration-300 ${active
                              ? 'w-7 bg-[#ffc24a]'
                              : 'w-1.5 bg-[#f4efe4]/45 hover:bg-[#f4efe4]/80'
                              }`}
                          />
                        </button>
                      )
                    })}
                  </div>

                  <button
                    type="button"
                    aria-label="Film unggulan berikutnya"
                    onClick={() => goHeroSlide(safeHeroIndex + 1, 1)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded text-[#c2b8a3] transition-colors hover:bg-[#1b1812]/80 hover:text-[#ffc24a]"
                  >
                    <svg
                      aria-hidden="true"
                      width="14"
                      height="14"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M6 3.5L10.5 8 6 12.5" />
                    </svg>
                  </button>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="mx-auto w-full max-w-[1380px] px-5 pb-10 pt-8 md:px-10">
            <h1 className="font-display text-4xl font-extrabold uppercase text-[#f4efe4] md:text-5xl">
              Segera Hadir di Bioskop
            </h1>
            <p className="mt-2 max-w-[60ch] text-sm text-[#c2b8a3]">
              Jadwal rilis mendatang dari TMDB wilayah Indonesia.
            </p>
          </div>
        )}
      </section>

      {/* ==================== BAND 2: 2x3 MULTI-FILTER BAR ==================== */}
      <section
        aria-label="Filter daftar film segera hadir"
        className="border-b border-[#2d2518] bg-[#16130e]"
      >
        <div className="mx-auto max-w-[1380px] px-5 py-5 md:px-10 md:py-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {/* Row 1, Col 1: Genre Dropdown */}
            <SearchableDropdown
              id="upcoming-genre-select"
              ariaLabel="Filter genre film mendatang"
              value={selectedGenreId}
              onChange={setSelectedGenreId}
              options={[
                {
                  value: 'ALL',
                  label: `Genre: Semua (${baseSortedMovies.length})`,
                },
                ...availableGenres.map((genre) => ({
                  value: String(genre.id),
                  label: `${genre.name} (${genre.count})`,
                  searchText: genre.name,
                })),
              ]}
              placeholder="Genre"
              searchPlaceholder="Cari genre..."
              emptyText="Genre tidak ditemukan"
              size="md"
              accent={selectedGenreId !== 'ALL'}
            />

            {/* Row 1, Col 2: Language Dropdown */}
            <SearchableDropdown
              id="upcoming-language-select"
              ariaLabel="Filter bahasa asli film"
              value={selectedLanguage}
              onChange={setSelectedLanguage}
              options={[
                { value: 'ALL', label: 'Bahasa: Semua' },
                ...availableLanguages.map((lang) => ({
                  value: lang.code,
                  label: `${lang.label} (${lang.count})`,
                  searchText: `${lang.label} ${lang.code}`,
                })),
              ]}
              placeholder="Bahasa"
              searchPlaceholder="Cari bahasa..."
              emptyText="Bahasa tidak ditemukan"
              size="md"
              accent={selectedLanguage !== 'ALL'}
            />

            {/* Row 1, Col 3: Rating Dropdown */}
            <SearchableDropdown
              id="upcoming-rating-select"
              ariaLabel="Filter rating"
              value={selectedRating}
              onChange={(val) => setSelectedRating(val as RatingFilter)}
              options={[
                { value: 'ALL', label: 'Rating: Semua' },
                { value: '7_PLUS', label: 'Rating 7.0 ke atas' },
                { value: '6_PLUS', label: 'Rating 6.0 ke atas' },
                { value: 'UNRATED', label: 'Belum ada rating' },
              ]}
              placeholder="Rating"
              searchPlaceholder="Cari rating..."
              emptyText="Pilihan tidak ditemukan"
              size="md"
              accent={selectedRating !== 'ALL'}
            />

            {/* Row 2, Col 1: Release Month/Year Dropdown */}
            <SearchableDropdown
              id="upcoming-month-select"
              ariaLabel="Filter bulan dan tahun rilis"
              value={selectedMonth}
              onChange={setSelectedMonth}
              options={[
                { value: 'ALL', label: 'Jadwal Rilis: Semua' },
                ...availableMonths.map((month) => ({
                  value: month.key,
                  label: `${month.label} (${month.count})`,
                  searchText: month.label,
                })),
              ]}
              placeholder="Jadwal Rilis"
              searchPlaceholder="Cari bulan atau tahun..."
              emptyText="Jadwal tidak ditemukan"
              size="md"
              accent={selectedMonth !== 'ALL'}
            />

            {/* Row 2, Col 2: Sort Order Dropdown */}
            <SearchableDropdown
              id="upcoming-sort-select"
              ariaLabel="Urutkan daftar film mendatang"
              value={selectedSort}
              onChange={(val) => setSelectedSort(val as SortOption)}
              options={[
                { value: 'RELEASE_ASC', label: 'Urutkan: Rilis Terdekat' },
                { value: 'RATING_DESC', label: 'Urutkan: Rating Tertinggi' },
                { value: 'POPULARITY_DESC', label: 'Urutkan: Paling Populer' },
                { value: 'TITLE_ASC', label: 'Urutkan: Judul A sampai Z' },
              ]}
              placeholder="Urutkan"
              searchPlaceholder="Cari urutan..."
              emptyText="Opsi tidak ditemukan"
              size="md"
              accent={selectedSort !== 'RELEASE_ASC'}
            />

            {/* Row 2, Col 3: Saved Reminder Filter Dropdown */}
            <SearchableDropdown
              id="upcoming-reminder-select"
              ariaLabel="Filter pengingat tersimpan"
              value={reminderFilter}
              onChange={(val) => setReminderFilter(val as ReminderFilter)}
              options={[
                {
                  value: 'ALL',
                  label: `Daftar: Semua Film (${baseSortedMovies.length})`,
                },
                {
                  value: 'SAVED',
                  label: `Pengingat Tersimpan (${savedIds.length})`,
                },
              ]}
              placeholder="Pengingat"
              searchPlaceholder="Cari status..."
              emptyText="Opsi tidak ditemukan"
              size="md"
              accent={reminderFilter === 'SAVED'}
            />
          </div>

          {hasActiveFilters && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#c2b8a3]">
              <span className="tabular">
                Menampilkan <strong className="text-[#ffd55a]">{filteredMovies.length}</strong>{' '}
                dari {baseSortedMovies.length} film mendatang.
              </span>
              <button
                type="button"
                onClick={resetAllFilters}
                className="link-underline-smooth font-bold uppercase tracking-[0.07em] text-[#ffc24a]"
              >
                Reset Semua Filter
              </button>
            </div>
          )}
        </div>
      </section>

      {/* ==================== BAND 3: POSTER SHELF & CATALOG RESULTS ==================== */}
      <section
        aria-labelledby="upcoming-results-heading"
        className="mx-auto max-w-[1380px] px-5 py-10 md:px-10 md:py-12"
      >
        {/* Loading State */}
        {isLoading && (
          <div className="space-y-5" role="status">
            <p className="text-xs font-medium text-[#c2b8a3]">
              Mengambil jadwal rilis mendatang dari TMDB Indonesia...
            </p>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={`up-sk-${idx}`} className="space-y-2.5">
                  <div className="aspect-[2/3] w-full border border-[#2a2317] bg-[#1b1812]" />
                  <div className="mx-auto h-4 w-3/4 bg-[#262118]" />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Error State */}
        {!isLoading && errorMessage && (
          <div
            role="alert"
            className="border border-[#9a6a12] bg-[#1b1812] p-6 md:p-8"
          >
            <h2 className="font-display text-2xl font-bold uppercase text-[#ffc24a]">
              Gagal Memuat Daftar Segera Hadir
            </h2>
            <p className="mt-2 max-w-[62ch] text-sm text-[#f4efe4]">
              {errorMessage}
            </p>
            <button
              type="button"
              onClick={onRetry}
              className={`${BTN_AMBER} mt-5 inline-flex min-h-11 items-center px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em]`}
            >
              <span className="relative z-[1]">Muat Ulang Daftar</span>
            </button>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !errorMessage && filteredMovies.length === 0 && (
          <div className="border border-[#332b1c] bg-[#1b1812] p-8">
            <h2
              id="upcoming-results-heading"
              className="font-display text-2xl font-bold uppercase text-[#f4efe4]"
            >
              {reminderFilter === 'SAVED'
                ? 'Belum Ada Pengingat Tersimpan'
                : 'Tidak Ada Film yang Cocok dengan Filter'}
            </h2>
            <p className="mt-2 max-w-[58ch] text-sm text-[#c2b8a3]">
              {reminderFilter === 'SAVED'
                ? 'Klik ikon penanda di pojok kanan atas poster film untuk menyimpannya di daftar pengingat peramban ini.'
                : 'Atur ulang pilihan filter untuk melihat seluruh jadwal rilis TMDB wilayah Indonesia.'}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={resetAllFilters}
                className={`${BTN_AMBER} inline-flex min-h-11 items-center px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em]`}
              >
                <span className="relative z-[1]">Tampilkan Semua Rilis</span>
              </button>
              <button
                type="button"
                onClick={onGoHome}
                className={`${BTN_DARK} inline-flex min-h-11 items-center px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em]`}
              >
                <span className="relative z-[1]">Lihat Sedang Tayang</span>
              </button>
            </div>
          </div>
        )}

        {/* Unfiltered: Horizontal "Rilis Terbaru" Shelf (exact reference rhythm) + Full 6-Col Grid */}
        {!isLoading && !errorMessage && filteredMovies.length > 0 && (
          <div className="space-y-12">
            {!hasActiveFilters && (
              <Reveal y={18}>
                <div className="mb-5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    <svg
                      aria-hidden="true"
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#ffc24a"
                      strokeWidth="2"
                    >
                      <rect x="3" y="4" width="18" height="16" />
                      <path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4" />
                    </svg>
                    <h2
                      id="upcoming-results-heading"
                      className="font-display text-2xl font-extrabold uppercase tracking-[0.02em] text-[#f4efe4] md:text-3xl"
                    >
                      Rilis Terdekat
                    </h2>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Geser daftar poster ke kiri"
                      onClick={() => scrollShelf(-1)}
                      className={`${BTN_DARK} inline-flex h-9 w-9 items-center justify-center`}
                    >
                      <span className="relative z-[1]">
                        <svg
                          aria-hidden="true"
                          width="14"
                          height="14"
                          viewBox="0 0 16 16"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path d="M10 3.5L5.5 8l4.5 4.5" />
                        </svg>
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label="Geser daftar poster ke kanan"
                      onClick={() => scrollShelf(1)}
                      className={`${BTN_DARK} inline-flex h-9 w-9 items-center justify-center`}
                    >
                      <span className="relative z-[1]">
                        <svg
                          aria-hidden="true"
                          width="14"
                          height="14"
                          viewBox="0 0 16 16"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path d="M6 3.5L10.5 8 6 12.5" />
                        </svg>
                      </span>
                    </button>
                  </div>
                </div>

                <div
                  ref={shelfRef}
                  className="flex gap-4 overflow-x-auto pb-3 scroll-smooth"
                >
                  {filteredMovies.slice(0, 10).map((movie, idx) =>
                    renderPosterCard(movie, idx, true),
                  )}
                </div>
              </Reveal>
            )}

            {/* Complete 6-Column Poster Grid (or filtered results grid) */}
            {(hasActiveFilters || filteredMovies.length > 6) && (
              <div>
                <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                  <h2
                    id={hasActiveFilters ? 'upcoming-results-heading' : undefined}
                    className="font-display text-2xl font-extrabold uppercase tracking-[0.02em] text-[#f4efe4] md:text-3xl"
                  >
                    {hasActiveFilters
                      ? `Hasil Pencarian (${filteredMovies.length} Film)`
                      : `Semua Jadwal Segera Hadir (${filteredMovies.length})`}
                  </h2>
                  <span className="text-xs text-[#c2b8a3]">
                    Klik poster untuk sinopsis, pemeran, dan trailer resmi.
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                  {filteredMovies.map((movie, idx) =>
                    renderPosterCard(movie, idx, false),
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
