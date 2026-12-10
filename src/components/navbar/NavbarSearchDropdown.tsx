import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { EASE_EXIT, EASE_OUT_EXPO } from '@/components/motion/Reveal'
import { SearchableDropdown } from '@/components/SearchableDropdown'
import { BTN_DARK } from '@/components/ui/buttonStyles'
import { buildShowtimesForMovie } from '@/features/cinema-3d/data/localSeed'
import { getTmdbImageUrl } from '@/lib/tmdb'
import type { StudioFilter } from '@/features/movies/store/useCatalogStore'
import type { ShowtimeItem } from '@/types/cinema'
import { TMDB_GENRE_ID_MAP, type TmdbMovieSummary } from '@/types/tmdb'

type StatusFilter = 'ALL' | 'NOW_PLAYING' | 'UPCOMING'

interface NavbarSearchDropdownProps {
  isOpen: boolean
  scrolled?: boolean
  query: string
  onQueryChange: (value: string) => void
  onClose: () => void
  nowPlaying: TmdbMovieSummary[]
  upcoming: TmdbMovieSummary[]
  isLoading: boolean
  initialStudio: StudioFilter
  onOpenMovieDetail: (movie: TmdbMovieSummary) => void
  onPickShowtime: (movie: TmdbMovieSummary, showtime: ShowtimeItem) => void
  onApplyCatalogFilter: (query: string, studio: StudioFilter) => void
}

const STATUS_TABS: { value: StatusFilter; label: string }[] = [
  { value: 'ALL', label: 'Semua' },
  { value: 'NOW_PLAYING', label: 'Tayang' },
  { value: 'UPCOMING', label: 'Segera' },
]

function formatShortDate(isoDate: string): string {
  if (!isoDate) return 'Jadwal menyusul'
  const parsed = new Date(`${isoDate}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return isoDate
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed)
}

export function NavbarSearchDropdown({
  isOpen,
  scrolled = false,
  query,
  onQueryChange,
  onClose,
  nowPlaying,
  upcoming,
  isLoading,
  initialStudio,
  onOpenMovieDetail,
  onPickShowtime,
  onApplyCatalogFilter,
}: NavbarSearchDropdownProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL')
  const [studioFilter, setStudioFilter] = useState<StudioFilter>(initialStudio)
  const [hoveredMovieId, setHoveredMovieId] = useState<number | null>(null)
  const reduced = useReducedMotion()

  useEffect(() => {
    if (!isOpen) {
      setHoveredMovieId(null)
      return
    }
    setStudioFilter(initialStudio)
    setStatusFilter(initialStudio === 'ALL' ? 'ALL' : 'NOW_PLAYING')
  }, [isOpen, initialStudio])

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  const indexedMovies = useMemo(() => {
    const map = new Map<
      number,
      {
        movie: TmdbMovieSummary
        status: 'NOW_PLAYING' | 'UPCOMING'
        showtimes: ShowtimeItem[]
        studioTypes: string[]
        genreNames: string[]
      }
    >()

    for (const movie of nowPlaying) {
      const showtimes = buildShowtimesForMovie(movie.id)
      const studioTypes = Array.from(new Set(showtimes.map((s) => s.studioType)))
      const genreNames = movie.genre_ids
        .map((id) => TMDB_GENRE_ID_MAP[id])
        .filter(Boolean)
      map.set(movie.id, {
        movie,
        status: 'NOW_PLAYING',
        showtimes,
        studioTypes,
        genreNames,
      })
    }

    for (const movie of upcoming) {
      if (map.has(movie.id)) continue
      const genreNames = movie.genre_ids
        .map((id) => TMDB_GENRE_ID_MAP[id])
        .filter(Boolean)
      map.set(movie.id, {
        movie,
        status: 'UPCOMING',
        showtimes: [],
        studioTypes: [],
        genreNames,
      })
    }

    return Array.from(map.values())
  }, [nowPlaying, upcoming])

  const filteredResults = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    return indexedMovies.filter((entry) => {
      if (statusFilter !== 'ALL' && entry.status !== statusFilter) {
        return false
      }
      if (studioFilter !== 'ALL') {
        if (entry.status !== 'NOW_PLAYING') return false
        if (!entry.studioTypes.includes(studioFilter)) return false
      }
      if (!normalized) return true
      return (
        entry.movie.title.toLowerCase().includes(normalized) ||
        entry.movie.original_title.toLowerCase().includes(normalized) ||
        entry.genreNames.some((g) => g.toLowerCase().includes(normalized))
      )
    })
  }, [indexedMovies, query, statusFilter, studioFilter])

  const hasNowPlayingMatches = useMemo(
    () => filteredResults.some((entry) => entry.status === 'NOW_PLAYING'),
    [filteredResults],
  )

  const hasActiveFilters =
    query.trim().length > 0 ||
    statusFilter !== 'ALL' ||
    studioFilter !== 'ALL'

  const handleReset = () => {
    onQueryChange('')
    setStatusFilter('ALL')
    setStudioFilter('ALL')
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          id="navbar-search-dropdown"
          role="region"
          aria-label="Filter dan hasil pencarian film"
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={
            reduced
              ? { opacity: 0, transition: { duration: 0.08 } }
              : {
                  opacity: 0,
                  y: -6,
                  scale: 0.98,
                  transition: { duration: 0.14, ease: EASE_EXIT },
                }
          }
          transition={{ duration: reduced ? 0.08 : 0.2, ease: EASE_OUT_EXPO }}
          className={`on-dark absolute top-full z-50 rounded-2xl border border-[#fff6c4]/22 bg-[#15120c]/74 text-[#f4efe4] shadow-[0_26px_64px_rgba(0,0,0,0.72),0_0_0_1px_rgba(255,194,74,0.12),inset_0_1.5px_0_rgba(255,246,196,0.32),inset_0_-1px_0_rgba(255,194,74,0.12)] backdrop-blur-2xl backdrop-saturate-150 ${
            scrolled
              ? 'inset-x-0 mt-2.5'
              : 'inset-x-4 mt-2 md:inset-x-auto md:right-10 md:w-[468px]'
          }`}
        >
          {/* Clipped liquid glass specular sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
          >
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 82% 40% at 50% 0%, rgba(255, 226, 140, 0.16) 0%, rgba(255, 194, 74, 0.04) 48%, rgba(255, 194, 74, 0) 80%), linear-gradient(155deg, rgba(255, 246, 196, 0.1) 0%, rgba(255, 246, 196, 0.02) 38%, rgba(0, 0, 0, 0.18) 100%)',
              }}
            />
          </div>

          {/* Responsive Filter Toolbar (stacked cleanly on mobile, single row on sm+) */}
          <div className="relative z-20 flex flex-col gap-2 rounded-t-2xl border-b border-[#fff6c4]/12 bg-[#1c1710]/45 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2.5">
            <div
              role="group"
              aria-label="Filter status film"
              className="grid w-full grid-cols-3 gap-1 rounded-xl border border-[#fff6c4]/14 bg-[#0d0b08]/68 p-1 shadow-[inset_0_1px_2px_rgba(0,0,0,0.55)] sm:inline-flex sm:w-auto"
            >
              {STATUS_TABS.map((tab) => {
                const active = statusFilter === tab.value
                return (
                  <motion.button
                    key={tab.value}
                    type="button"
                    aria-pressed={active}
                    whileTap={reduced ? undefined : { scale: 0.95 }}
                    onClick={() => {
                      setStatusFilter(tab.value)
                      if (tab.value === 'UPCOMING') {
                        setStudioFilter('ALL')
                      }
                    }}
                    className={`relative min-h-9 rounded-lg px-3 text-[11px] font-bold uppercase tracking-[0.06em] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#ffc24a] sm:min-h-8 ${
                      active
                        ? 'text-[#ffd55a]'
                        : 'text-[#c2b8a3] hover:text-[#f4efe4]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="navbar-search-status-glass"
                        aria-hidden="true"
                        transition={
                          reduced
                            ? { duration: 0.01 }
                            : {
                                type: 'spring',
                                stiffness: 430,
                                damping: 32,
                                mass: 0.72,
                              }
                        }
                        className="pointer-events-none absolute inset-0 rounded-lg border border-[#fff2b8]/30 bg-gradient-to-b from-[#fff2b8]/20 via-[#ffc24a]/14 to-[#ffc24a]/6 shadow-[inset_0_1px_0_rgba(255,246,196,0.42),inset_0_-1px_0_rgba(255,194,74,0.16),0_6px_16px_rgba(0,0,0,0.34)]"
                      />
                    )}
                    <span className="relative z-[1]">{tab.label}</span>
                  </motion.button>
                )
              })}
            </div>

            <div className="relative w-full sm:w-[168px]">
              <label htmlFor="navbar-filter-studio" className="sr-only">
                Filter kelas studio
              </label>
              <SearchableDropdown
                id="navbar-filter-studio"
                ariaLabel="Filter kelas studio"
                value={studioFilter}
                disabled={statusFilter === 'UPCOMING'}
                onChange={(value) => {
                  const next = value as StudioFilter
                  setStudioFilter(next)
                  if (next !== 'ALL' && statusFilter === 'ALL') {
                    setStatusFilter('NOW_PLAYING')
                  }
                }}
                options={[
                  { value: 'ALL', label: 'Semua Studio' },
                  { value: 'IMAX', label: 'IMAX' },
                  { value: 'DOLBY', label: 'Dolby Atmos' },
                  { value: 'PREMIERE', label: 'Premiere' },
                  { value: 'REGULAR', label: 'Regular' },
                ]}
                placeholder="Semua Studio"
                searchPlaceholder="Cari studio..."
                emptyText="Studio tidak ditemukan"
                size="sm"
                surface="ground"
                uppercase
                usePortal={false}
                align="right"
              />
            </div>
          </div>

          {/* Scrollable Live Results */}
          <div
            data-lenis-prevent
            className="relative z-10 max-h-[320px] overflow-y-auto p-1.5"
          >
            {isLoading && indexedMovies.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-[#c2b8a3]">
                Mengambil daftar film dari TMDB Indonesia...
              </div>
            ) : filteredResults.length === 0 ? (
              <div className="px-3.5 py-5">
                <p className="font-display text-xl font-bold uppercase text-[#f4efe4]">
                  Tidak Ada Film yang Cocok
                </p>
                <p className="mt-1 text-xs text-[#c2b8a3]">
                  {query.trim()
                    ? `Judul "${query.trim()}" tidak ditemukan pada filter saat ini.`
                    : 'Tidak ada film pada kombinasi filter status dan studio ini.'}
                </p>
                <button
                  type="button"
                  onClick={handleReset}
                  className="mt-3 inline-flex min-h-8 items-center rounded-lg bg-[#ffc24a] px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#0b0b0b] transition-colors hover:bg-[#ffd55a] active:scale-95"
                >
                  Reset Filter
                </button>
              </div>
            ) : (
              <ul
                className="space-y-0.5"
                onMouseLeave={() => setHoveredMovieId(null)}
              >
                {filteredResults.slice(0, 8).map((entry) => {
                  const thumb = getTmdbImageUrl(entry.movie.poster_path, 'w342')
                  const matchingSlot =
                    studioFilter === 'ALL'
                      ? entry.showtimes[0]
                      : entry.showtimes.find(
                          (s) => s.studioType === studioFilter,
                        ) ?? entry.showtimes[0]
                  const isHovered = hoveredMovieId === entry.movie.id

                  return (
                    <li
                      key={entry.movie.id}
                      onMouseEnter={() => setHoveredMovieId(entry.movie.id)}
                      className="relative flex items-center justify-between gap-3 rounded-xl px-2.5 py-2"
                    >
                      {isHovered && (
                        <motion.span
                          layoutId="navbar-search-row-glass"
                          aria-hidden="true"
                          transition={
                            reduced
                              ? { duration: 0.01 }
                              : {
                                  type: 'spring',
                                  stiffness: 420,
                                  damping: 34,
                                  mass: 0.72,
                                }
                          }
                          className="pointer-events-none absolute inset-0 rounded-xl border border-[#fff2b8]/22 bg-gradient-to-b from-[#fff2b8]/14 via-[#ffc24a]/8 to-[#ffc24a]/3 shadow-[inset_0_1px_0_rgba(255,246,196,0.34),0_6px_18px_rgba(0,0,0,0.28)]"
                        />
                      )}

                      <button
                        type="button"
                        onFocus={() => setHoveredMovieId(entry.movie.id)}
                        onClick={() => {
                          onOpenMovieDetail(entry.movie)
                          onClose()
                        }}
                        className="group relative z-[1] flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <div className="aspect-[2/3] w-[38px] shrink-0 overflow-hidden rounded-md border border-[#fff6c4]/18 bg-[#1b1812]">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={`Poster ${entry.movie.title}`}
                              width={38}
                              height={57}
                              decoding="async"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[9px] text-[#c2b8a3]">
                              Film
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div
                            className={`truncate font-display text-lg font-bold uppercase leading-tight transition-colors duration-200 ${
                              isHovered
                                ? 'text-[#ffd55a]'
                                : 'text-[#f4efe4] group-hover:text-[#ffd55a]'
                            }`}
                          >
                            {entry.movie.title}
                          </div>
                          <div className="tabular mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-[#c2b8a3]">
                            <span
                              className={
                                entry.status === 'NOW_PLAYING'
                                  ? 'font-semibold text-[#ffc24a]'
                                  : 'font-semibold text-[#e5a32b]'
                              }
                            >
                              {entry.status === 'NOW_PLAYING'
                                ? 'Sedang Tayang'
                                : `Segera · ${formatShortDate(entry.movie.release_date)}`}
                            </span>
                            {entry.movie.vote_average > 0 && (
                              <span>
                                TMDB {entry.movie.vote_average.toFixed(1)}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>

                      <div className="relative z-[1] shrink-0">
                        {matchingSlot ? (
                          <button
                            type="button"
                            onClick={() => {
                              onPickShowtime(entry.movie, matchingSlot)
                              onClose()
                            }}
                            className="tabular min-h-8 rounded-lg bg-[#ffc24a] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.05em] text-[#0b0b0b] shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] transition-all duration-200 hover:bg-[#ffd55a] active:scale-95"
                          >
                            {matchingSlot.timeLabel}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              onOpenMovieDetail(entry.movie)
                              onClose()
                            }}
                            className={`${BTN_DARK} inline-flex min-h-8 items-center justify-center rounded-lg border-[#fff6c4]/22 bg-[#16120c]/70 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.05em]`}
                          >
                            <span className="relative z-[1]">Detail</span>
                          </button>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {/* Unified Compact Liquid Glass Footer */}
          <div className="relative z-[1] flex items-center justify-between gap-2 rounded-b-2xl border-t border-[#fff6c4]/12 bg-[#1c1710]/45 px-3.5 py-2.5">
            <div className="flex items-center gap-3">
              <span className="tabular text-[11px] font-semibold text-[#c2b8a3]">
                {isLoading
                  ? 'Memuat...'
                  : `${filteredResults.length} film cocok`}
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="link-underline-smooth py-0.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#ffc24a] hover:text-[#ffd55a]"
                >
                  Reset
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {statusFilter !== 'UPCOMING' && hasNowPlayingMatches && (
                <button
                  type="button"
                  onClick={() => {
                    onApplyCatalogFilter(query, studioFilter)
                    onClose()
                  }}
                  className="min-h-7 rounded-lg border border-[#fff2b8]/26 bg-gradient-to-b from-[#fff2b8]/14 to-[#ffc24a]/6 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.06em] text-[#ffd55a] shadow-[inset_0_1px_0_rgba(255,246,196,0.3)] transition-all duration-200 hover:border-[#ffc24a] hover:bg-[#ffc24a] hover:text-[#0b0b0b] active:scale-95"
                >
                  Buka di Katalog
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="link-underline-smooth min-h-7 px-1.5 text-[10px] font-bold uppercase tracking-[0.06em] text-[#c2b8a3] hover:text-[#f4efe4]"
              >
                Tutup
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
