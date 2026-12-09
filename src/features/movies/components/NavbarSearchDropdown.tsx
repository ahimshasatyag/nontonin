import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { EASE_EXIT, EASE_OUT_EXPO } from '@/components/motion/Reveal'
import { SearchableDropdown } from '@/components/SearchableDropdown'
import { BTN_DARK } from '@/components/ui/buttonStyles'
import { buildShowtimesForMovie } from '@/features/booking/data/localSeed'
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
  const reduced = useReducedMotion()

  useEffect(() => {
    if (!isOpen) return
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
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={
            reduced
              ? { opacity: 0, transition: { duration: 0.08 } }
              : {
                  opacity: 0,
                  y: -4,
                  transition: { duration: 0.14, ease: EASE_EXIT },
                }
          }
          transition={{ duration: reduced ? 0.08 : 0.18, ease: EASE_OUT_EXPO }}
          className={`on-dark absolute top-full z-50 border bg-[#12100c] text-[#f4efe4] shadow-[0_18px_40px_rgba(0,0,0,0.52)] ${
            scrolled
              ? 'inset-x-0 mt-2.5 overflow-hidden rounded-2xl border-[#fff6c4]/22'
              : 'inset-x-4 mt-1.5 border-[#4a3c22] md:inset-x-auto md:right-10 md:w-[460px]'
          }`}
        >
          {/* Responsive Filter Toolbar (stacked cleanly on mobile, single row on sm+) */}
          <div className="flex flex-col gap-2 border-b border-[#2d2518] bg-[#181510] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2.5">
            <div
              role="group"
              aria-label="Filter status film"
              className="grid w-full grid-cols-3 border border-[#332b1c] bg-[#12100c] sm:inline-flex sm:w-auto"
            >
              {STATUS_TABS.map((tab) => {
                const active = statusFilter === tab.value
                return (
                  <button
                    key={tab.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setStatusFilter(tab.value)
                      if (tab.value === 'UPCOMING') {
                        setStudioFilter('ALL')
                      }
                    }}
                    className={`min-h-9 px-3 text-[11px] font-bold uppercase tracking-[0.06em] transition-colors sm:min-h-8 ${
                      active
                        ? 'bg-[#ffc24a] text-[#0b0b0b]'
                        : 'text-[#c2b8a3] hover:text-[#f4efe4]'
                    }`}
                  >
                    {tab.label}
                  </button>
                )
              })}
            </div>

            <div className="relative w-full sm:w-[164px]">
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
          <div data-lenis-prevent className="max-h-[320px] overflow-y-auto">
            {isLoading && indexedMovies.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-[#c2b8a3]">
                Mengambil daftar film dari TMDB Indonesia...
              </div>
            ) : filteredResults.length === 0 ? (
              <div className="px-4 py-5">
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
                  className="mt-3 inline-flex min-h-8 items-center bg-[#ffc24a] px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#0b0b0b] hover:bg-[#ffd55a]"
                >
                  Reset Filter
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-[#241e14]">
                {filteredResults.slice(0, 8).map((entry) => {
                  const thumb = getTmdbImageUrl(entry.movie.poster_path, 'w342')
                  const matchingSlot =
                    studioFilter === 'ALL'
                      ? entry.showtimes[0]
                      : entry.showtimes.find(
                          (s) => s.studioType === studioFilter,
                        ) ?? entry.showtimes[0]

                  return (
                    <li
                      key={entry.movie.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-[#1b1812]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onOpenMovieDetail(entry.movie)
                          onClose()
                        }}
                        className="group flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <div className="aspect-[2/3] w-[38px] shrink-0 overflow-hidden border border-[#332b1c] bg-[#1b1812]">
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
                          <div className="truncate font-display text-lg font-bold uppercase leading-tight text-[#f4efe4] group-hover:text-[#ffc24a]">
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

                      <div className="shrink-0">
                        {matchingSlot ? (
                          <button
                            type="button"
                            onClick={() => {
                              onPickShowtime(entry.movie, matchingSlot)
                              onClose()
                            }}
                            className="tabular min-h-8 bg-[#ffc24a] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.05em] text-[#0b0b0b] transition-colors hover:bg-[#ffd55a]"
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
                            className={`${BTN_DARK} inline-flex min-h-8 items-center justify-center border-[#3b311f] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.05em]`}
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

          {/* Unified Compact Footer */}
          <div className="flex items-center justify-between gap-2 border-t border-[#2d2518] bg-[#181510] px-3.5 py-2">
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
                  className="min-h-7 border border-[#4a3c22] bg-[#12100c] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.06em] text-[#ffd55a] transition-colors hover:border-[#ffc24a] hover:bg-[#ffc24a] hover:text-[#0b0b0b]"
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
