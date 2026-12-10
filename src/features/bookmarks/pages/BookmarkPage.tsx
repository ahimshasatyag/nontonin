import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  ApertureReveal,
  EASE_EXIT,
  EASE_OUT_EXPO,
  Reveal,
} from '@/components/motion/Reveal'
import {
  SearchableDropdown,
  type DropdownOption,
} from '@/components/SearchableDropdown'
import {
  BTN_ACTIVE_GOLD,
  BTN_AMBER,
  BTN_DARK,
} from '@/components/ui/buttonStyles'
import { buildShowtimesForMovie } from '@/features/cinema-3d/data/localSeed'
import {
  BOOKMARK_UPDATED_EVENT,
  readBookmarkedIds,
  writeBookmarkedIds,
} from '@/lib/bookmarks'
import { getTmdbImageUrl } from '@/lib/tmdb'
import { useAuthStore } from '@/stores/useAuthStore'
import type { ShowtimeItem, StudioType } from '@/types/cinema'
import { TMDB_GENRE_ID_MAP, type TmdbMovieSummary } from '@/types/tmdb'

type BookmarkStatus = 'NOW_PLAYING' | 'UPCOMING' | 'FINISHED'
type StatusFilter = 'ALL' | BookmarkStatus
type SortOption = 'saved' | 'release_asc' | 'rating_desc' | 'title_asc'
type ViewMode = 'list' | 'grid'

interface BookmarkEntry {
  movie: TmdbMovieSummary
  savedIndex: number
  status: BookmarkStatus
  genres: string
  showtimes: ShowtimeItem[]
  studioFormats: StudioType[]
  daysUntilRelease: number | null
}

interface BookmarkPageProps {
  upcoming: TmdbMovieSummary[]
  nowPlaying: TmdbMovieSummary[]
  movieCache: Record<number, TmdbMovieSummary>
  isLoading: boolean
  onOpenMovieDetail: (movie: TmdbMovieSummary) => void
  onPickShowtime: (movie: TmdbMovieSummary, showtime: ShowtimeItem) => void
  onGoUpcoming: () => void
  onGoHome: () => void
}

const SORT_OPTIONS: DropdownOption[] = [
  { value: 'saved', label: 'Urutkan: Terbaru Disimpan' },
  { value: 'release_asc', label: 'Urutkan: Rilis Terdekat' },
  { value: 'rating_desc', label: 'Urutkan: Rating Tertinggi' },
  { value: 'title_asc', label: 'Urutkan: Judul A sampai Z' },
]

const STUDIO_DISPLAY_ORDER: StudioType[] = [
  'IMAX',
  'DOLBY',
  'PREMIERE',
  'REGULAR',
]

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

function formatShortIndonesianDate(isoDate: string): string {
  if (!isoDate) return 'Segera'
  const parsed = new Date(`${isoDate}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return isoDate
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
  }).format(parsed)
}

function computeDaysUntilRelease(isoDate: string): number | null {
  if (!isoDate) return null
  const release = new Date(`${isoDate}T00:00:00`)
  if (Number.isNaN(release.getTime())) return null
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const diffMs = release.getTime() - today.getTime()
  return Math.ceil(diffMs / 86_400_000)
}

function formatStudioTag(type: StudioType): string {
  if (type === 'DOLBY') return 'Dolby Atmos'
  if (type === 'PREMIERE') return 'Premiere'
  if (type === 'REGULAR') return 'Regular'
  return 'IMAX'
}

export function BookmarkPage({
  upcoming,
  nowPlaying,
  movieCache,
  isLoading,
  onOpenMovieDetail,
  onPickShowtime,
  onGoUpcoming,
  onGoHome,
}: BookmarkPageProps) {
  const reduced = useReducedMotion()
  const authUserId = useAuthStore((s) => s.user?.id ?? null)
  const [savedIds, setSavedIds] = useState<number[]>(() =>
    readBookmarkedIds(authUserId),
  )
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL')
  const [sortBy, setSortBy] = useState<SortOption>('saved')
  const [viewMode, setViewMode] = useState<ViewMode>('list')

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

  const bookmarkedEntries = useMemo<BookmarkEntry[]>(() => {
    const nowPlayingIds = new Set(nowPlaying.map((m) => m.id))
    const upcomingIds = new Set(upcoming.map((m) => m.id))
    const lookup = new Map<number, TmdbMovieSummary>()

    for (const movie of nowPlaying) lookup.set(movie.id, movie)
    for (const movie of upcoming) {
      if (!lookup.has(movie.id)) lookup.set(movie.id, movie)
    }
    for (const movie of Object.values(movieCache)) {
      if (!lookup.has(movie.id)) lookup.set(movie.id, movie)
    }

    const entries: BookmarkEntry[] = []

    savedIds.forEach((id, savedIndex) => {
      const movie = lookup.get(id)
      if (!movie) return

      const daysUntilRelease = computeDaysUntilRelease(movie.release_date)
      let status: BookmarkStatus = 'FINISHED'
      if (nowPlayingIds.has(movie.id)) {
        status = 'NOW_PLAYING'
      } else if (
        upcomingIds.has(movie.id) ||
        (daysUntilRelease !== null && daysUntilRelease > 0)
      ) {
        status = 'UPCOMING'
      }

      const showtimes =
        status === 'NOW_PLAYING' ? buildShowtimesForMovie(movie.id) : []
      const formatSet = new Set(showtimes.map((item) => item.studioType))
      const studioFormats = STUDIO_DISPLAY_ORDER.filter((type) =>
        formatSet.has(type),
      )

      const genres = movie.genre_ids
        .map((gid) => TMDB_GENRE_ID_MAP[gid])
        .filter(Boolean)
        .slice(0, 2)
        .join(', ')

      entries.push({
        movie,
        savedIndex,
        status,
        genres,
        showtimes,
        studioFormats,
        daysUntilRelease,
      })
    })

    return entries
  }, [savedIds, nowPlaying, upcoming, movieCache])

  const counts = useMemo(() => {
    let nowPlayingCount = 0
    let upcomingCount = 0
    let finishedCount = 0

    for (const entry of bookmarkedEntries) {
      if (entry.status === 'NOW_PLAYING') nowPlayingCount += 1
      else if (entry.status === 'UPCOMING') upcomingCount += 1
      else finishedCount += 1
    }

    return {
      ALL: bookmarkedEntries.length,
      NOW_PLAYING: nowPlayingCount,
      UPCOMING: upcomingCount,
      FINISHED: finishedCount,
    }
  }, [bookmarkedEntries])

  const filteredEntries = useMemo(() => {
    const matches = bookmarkedEntries.filter((entry) => {
      if (statusFilter !== 'ALL' && entry.status !== statusFilter) return false
      return true
    })

    return [...matches].sort((a, b) => {
      if (sortBy === 'saved') {
        return b.savedIndex - a.savedIndex
      }
      if (sortBy === 'release_asc') {
        const aTime = a.movie.release_date
          ? Date.parse(`${a.movie.release_date}T00:00:00`)
          : Number.POSITIVE_INFINITY
        const bTime = b.movie.release_date
          ? Date.parse(`${b.movie.release_date}T00:00:00`)
          : Number.POSITIVE_INFINITY
        return aTime - bTime
      }
      if (sortBy === 'rating_desc') {
        return b.movie.vote_average - a.movie.vote_average
      }
      return a.movie.title.localeCompare(b.movie.title, 'id-ID')
    })
  }, [bookmarkedEntries, statusFilter, sortBy])

  const handleRemoveBookmark = (movieId: number) => {
    const next = savedIds.filter((id) => id !== movieId)
    setSavedIds(next)
    writeBookmarkedIds(next, authUserId)
  }

  const handleRemoveFinished = () => {
    const finishedIds = new Set(
      bookmarkedEntries
        .filter((entry) => entry.status === 'FINISHED')
        .map((entry) => entry.movie.id),
    )
    if (finishedIds.size === 0) return
    const next = savedIds.filter((id) => !finishedIds.has(id))
    setSavedIds(next)
    writeBookmarkedIds(next, authUserId)
    if (statusFilter === 'FINISHED') {
      setStatusFilter('ALL')
    }
  }

  const handlePrimaryAction = (entry: BookmarkEntry) => {
    if (entry.status === 'NOW_PLAYING' && entry.showtimes.length > 0) {
      onPickShowtime(entry.movie, entry.showtimes[0])
      return
    }
    onOpenMovieDetail(entry.movie)
  }

  const statusTabs: { key: StatusFilter; label: string; count: number }[] = [
    { key: 'ALL', label: 'Semua', count: counts.ALL },
    { key: 'NOW_PLAYING', label: 'Sedang Tayang', count: counts.NOW_PLAYING },
    { key: 'UPCOMING', label: 'Akan Tayang', count: counts.UPCOMING },
    { key: 'FINISHED', label: 'Selesai', count: counts.FINISHED },
  ]

  const hasActiveFilters = statusFilter !== 'ALL'

  const subtitleText =
    bookmarkedEntries.length === 0
      ? 'Belum ada film tersimpan di peramban ini'
      : counts.NOW_PLAYING > 0
        ? `${bookmarkedEntries.length} film tersimpan · ${counts.NOW_PLAYING} sedang tayang`
        : `${bookmarkedEntries.length} film tersimpan · ${counts.UPCOMING} akan tayang`

  return (
    <div className="min-h-screen bg-[#12100c] pt-[74px] text-[#f4efe4] md:pt-[84px]">
      <section
        aria-labelledby="bookmark-page-heading"
        className="mx-auto max-w-[1160px] px-5 py-8 sm:py-10 md:px-10 md:py-12"
      >
        {/* Header Bar */}
        <Reveal>
          <ApertureReveal delay={0.04}>
            <h1
              id="bookmark-page-heading"
              className="font-display text-4xl font-extrabold uppercase leading-none tracking-[-0.02em] text-[#f4efe4] sm:text-5xl"
            >
              Bookmark Saya
            </h1>
          </ApertureReveal>
          <p className="tabular mt-2 text-sm text-[#c2b8a3]">{subtitleText}</p>
        </Reveal>

        {/* Filter Pills, Sort Dropdown & View Mode Switch */}
        <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="group"
            aria-label="Filter status film bookmark"
            className="flex flex-wrap items-center gap-2"
          >
            {statusTabs.map((tab) => {
              const isActive = statusFilter === tab.key
              return (
                <motion.button
                  key={tab.key}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setStatusFilter(tab.key)}
                  whileTap={reduced ? undefined : { scale: 0.95 }}
                  transition={{ duration: 0.14 }}
                  className={`tabular relative inline-flex min-h-10 items-center rounded-full border px-4 py-1.5 text-xs font-bold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffc24a] ${isActive
                      ? 'border-transparent text-[#ffd55a]'
                      : 'border-[#332b1c] bg-[#16130e] text-[#c2b8a3] hover:border-[#6e5832] hover:bg-[#1e1a13] hover:text-[#f4efe4]'
                    }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="bookmark-status-pill"
                      aria-hidden="true"
                      transition={
                        reduced
                          ? { duration: 0.01 }
                          : { type: 'spring', stiffness: 440, damping: 34 }
                      }
                      className="pointer-events-none absolute inset-0 rounded-full border border-[#ffc24a] bg-[#2a2110]"
                    />
                  )}
                  <span className="relative z-[1]">
                    {tab.label} ({tab.count})
                  </span>
                </motion.button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:flex-nowrap">
            <SearchableDropdown
              ariaLabel="Urutkan daftar bookmark"
              options={SORT_OPTIONS}
              value={sortBy}
              onChange={(val) => setSortBy(val as SortOption)}
              searchPlaceholder="Cari urutan..."
              size="sm"
              uppercase={false}
              surface="ground"
              usePortal
              align="right"
              className="min-w-[210px] flex-1 sm:flex-none"
            />

            <div
              role="group"
              aria-label="Mode tampilan bookmark"
              className="relative inline-grid shrink-0 grid-cols-2 overflow-hidden rounded border border-[#332b1c] bg-[#16130e]"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-1/2 z-[1] w-px -translate-x-1/2 bg-[#332b1c]"
              />
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label="Tampilan daftar"
                aria-pressed={viewMode === 'list'}
                className={`group relative inline-flex min-h-10 min-w-11 items-center justify-center transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#ffc24a] ${viewMode === 'list'
                    ? 'text-[#ffd55a]'
                    : 'text-[#9b907d] hover:text-[#f4efe4]'
                  }`}
              >
                {viewMode === 'list' && (
                  <motion.span
                    layoutId="bookmark-view-indicator"
                    aria-hidden="true"
                    transition={
                      reduced
                        ? { duration: 0.01 }
                        : { type: 'spring', stiffness: 460, damping: 34 }
                    }
                    className="absolute inset-0 bg-[#2a2110]"
                  />
                )}
                <motion.span
                  aria-hidden="true"
                  whileTap={reduced ? undefined : { scale: 0.86 }}
                  transition={{ duration: 0.14 }}
                  className="relative z-[2] inline-flex items-center justify-center"
                >
                  <svg
                    aria-hidden="true"
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  >
                    <line x1="8" y1="6" x2="21" y2="6" />
                    <line x1="8" y1="12" x2="21" y2="12" />
                    <line x1="8" y1="18" x2="21" y2="18" />
                    <circle cx="4" cy="6" r="1" fill="currentColor" />
                    <circle cx="4" cy="12" r="1" fill="currentColor" />
                    <circle cx="4" cy="18" r="1" fill="currentColor" />
                  </svg>
                </motion.span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Tampilan kisi"
                aria-pressed={viewMode === 'grid'}
                className={`group relative inline-flex min-h-10 min-w-11 items-center justify-center transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#ffc24a] ${viewMode === 'grid'
                    ? 'text-[#ffd55a]'
                    : 'text-[#9b907d] hover:text-[#f4efe4]'
                  }`}
              >
                {viewMode === 'grid' && (
                  <motion.span
                    layoutId="bookmark-view-indicator"
                    aria-hidden="true"
                    transition={
                      reduced
                        ? { duration: 0.01 }
                        : { type: 'spring', stiffness: 460, damping: 34 }
                    }
                    className="absolute inset-0 bg-[#2a2110]"
                  />
                )}
                <motion.span
                  aria-hidden="true"
                  whileTap={reduced ? undefined : { scale: 0.86 }}
                  transition={{ duration: 0.14 }}
                  className="relative z-[2] inline-flex items-center justify-center"
                >
                  <svg
                    aria-hidden="true"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="3" y="3" width="7" height="7" rx="1" />
                    <rect x="14" y="3" width="7" height="7" rx="1" />
                    <rect x="3" y="14" width="7" height="7" rx="1" />
                    <rect x="14" y="14" width="7" height="7" rx="1" />
                  </svg>
                </motion.span>
              </button>
            </div>
          </div>
        </div>

        {/* Main Content States */}
        {isLoading && bookmarkedEntries.length === 0 && savedIds.length > 0 ? (
          <div className="mt-6 space-y-4" role="status">
            <p className="text-xs font-medium text-[#c2b8a3]">
              Memuat detail film dari daftar bookmark...
            </p>
            <div className="divide-y divide-[#2a2317] border-t border-[#2a2317]">
              {Array.from({ length: Math.min(3, savedIds.length) }).map(
                (_, idx) => (
                  <div
                    key={`bm-sk-${idx}`}
                    className="flex items-center gap-4 py-5"
                  >
                    <div className="aspect-[2/3] w-[72px] shrink-0 rounded bg-[#1b1812]" />
                    <div className="min-w-0 flex-1 space-y-2.5">
                      <div className="h-5 w-36 rounded bg-[#1b1812]" />
                      <div className="h-6 w-2/5 rounded bg-[#1b1812]" />
                      <div className="h-4 w-1/3 rounded bg-[#1b1812]" />
                    </div>
                  </div>
                ),
              )}
            </div>
          </div>
        ) : bookmarkedEntries.length === 0 ? (
          <div className="mt-8 rounded border border-[#332b1c] bg-[#1b1812] p-8">
            <h2 className="font-display text-2xl font-bold uppercase text-[#f4efe4] md:text-3xl">
              Belum Ada Film di Bookmark
            </h2>
            <p className="mt-2 max-w-[58ch] text-sm leading-relaxed text-[#c2b8a3]">
              Tandai film yang ingin kamu pantau di halaman Segera Hadir agar
              mudah dicek kembali saat jadwal penayangan tersedia.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onGoUpcoming}
                className={`${BTN_AMBER} inline-flex min-h-11 items-center px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em]`}
              >
                <span className="relative z-[1]">Buka Segera Hadir</span>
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
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            {filteredEntries.length === 0 ? (
              <motion.div
                key={`bookmark-empty-${statusFilter}`}
                initial={
                  reduced ? { opacity: 1 } : { opacity: 0, y: 10, scale: 0.99 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={
                  reduced
                    ? { opacity: 0, transition: { duration: 0.08 } }
                    : {
                      opacity: 0,
                      y: -6,
                      scale: 0.99,
                      transition: { duration: 0.16, ease: EASE_EXIT },
                    }
                }
                transition={{
                  duration: reduced ? 0.1 : 0.24,
                  ease: EASE_OUT_EXPO,
                }}
                className="mt-6 rounded border border-[#332b1c] bg-[#1b1812] p-7"
              >
                <h2 className="font-display text-2xl font-bold uppercase text-[#f4efe4]">
                  Tidak Ada Film yang Cocok
                </h2>
                <p className="mt-1.5 text-sm text-[#c2b8a3]">
                  Tidak ditemukan film bookmark untuk filter status yang dipilih.
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => setStatusFilter('ALL')}
                    className={`${BTN_DARK} mt-5 inline-flex min-h-10 items-center px-4 py-2 text-xs font-bold uppercase tracking-[0.07em]`}
                  >
                    <span className="relative z-[1]">Reset Filter</span>
                  </button>
                )}
              </motion.div>
            ) : viewMode === 'list' ? (
              <motion.div
                key={`bookmark-view-list-${statusFilter}`}
                initial={
                  reduced ? { opacity: 1 } : { opacity: 0, y: 10, scale: 0.99 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={
                  reduced
                    ? { opacity: 0, transition: { duration: 0.08 } }
                    : {
                      opacity: 0,
                      y: -6,
                      scale: 0.99,
                      transition: { duration: 0.16, ease: EASE_EXIT },
                    }
                }
                transition={{
                  duration: reduced ? 0.1 : 0.24,
                  ease: EASE_OUT_EXPO,
                }}
                className="mt-4 divide-y divide-[#2a2317] border-t border-[#2a2317]"
              >
                {filteredEntries.map((entry, idx) => {
                  const {
                    movie,
                    status,
                    genres,
                    showtimes,
                    studioFormats,
                    daysUntilRelease,
                  } = entry
                  const posterUrl = getTmdbImageUrl(movie.poster_path, 'w185')

                  const metaRightText =
                    status === 'NOW_PLAYING'
                      ? [
                        ...studioFormats.slice(0, 3).map(formatStudioTag),
                        movie.vote_average > 0
                          ? `TMDB ${movie.vote_average.toFixed(1)}`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')
                      : status === 'UPCOMING'
                        ? [
                          `Rilis ${formatShortIndonesianDate(movie.release_date)}`,
                          daysUntilRelease !== null && daysUntilRelease > 0
                            ? `${daysUntilRelease} hari lagi`
                            : daysUntilRelease === 0
                              ? 'Rilis hari ini'
                              : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')
                        : `Rilis ${formatIndonesianDate(movie.release_date)}`

                  const bottomMetaText =
                    status === 'NOW_PLAYING'
                      ? [
                        genres || null,
                        `${showtimes.length} jadwal hari ini`,
                      ]
                        .filter(Boolean)
                        .join(' · ')
                      : status === 'UPCOMING'
                        ? [genres || null, 'Pengingat aktif di peramban']
                          .filter(Boolean)
                          .join(' · ')
                        : [genres || null, 'Tidak lagi diputar di bioskop']
                          .filter(Boolean)
                          .join(' · ')

                  return (
                    <motion.article
                      key={movie.id}
                      initial={reduced ? { opacity: 1 } : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: reduced ? 0.08 : 0.22,
                        delay: reduced ? 0 : Math.min(idx * 0.03, 0.18),
                        ease: EASE_OUT_EXPO,
                      }}
                      className="flex flex-col gap-4 py-5 transition-colors sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-start gap-4 sm:items-center">
                        <button
                          type="button"
                          onClick={() => onOpenMovieDetail(movie)}
                          aria-label={`Buka detail ${movie.title}`}
                          className="group block aspect-[2/3] w-[68px] shrink-0 overflow-hidden rounded border border-[#332b1c] bg-[#1b1812] sm:w-[76px]"
                        >
                          {posterUrl ? (
                            <img
                              src={posterUrl}
                              alt={`Poster ${movie.title}`}
                              width={185}
                              height={278}
                              loading="lazy"
                              decoding="async"
                              className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04] ${status === 'FINISHED' ? 'opacity-70 grayscale-[35%]' : ''
                                }`}
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center p-1.5 text-center text-[10px] font-semibold text-[#9b907d]">
                              2:3
                            </div>
                          )}
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs">
                            {status === 'NOW_PLAYING' ? (
                              <span className="inline-flex items-center rounded border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                                Sedang Tayang
                              </span>
                            ) : status === 'UPCOMING' ? (
                              <span className="inline-flex items-center rounded border border-[#ffc24a]/45 bg-[#2a2110] px-2.5 py-0.5 text-[11px] font-bold text-[#ffd55a]">
                                Akan Tayang
                              </span>
                            ) : (
                              <span className="inline-flex items-center rounded border border-[#3d3424] bg-[#1c1812] px-2.5 py-0.5 text-[11px] font-semibold text-[#9b907d]">
                                Selesai Tayang
                              </span>
                            )}

                            {metaRightText && (
                              <span className="tabular text-xs font-medium text-[#c2b8a3]">
                                {metaRightText}
                              </span>
                            )}
                          </div>

                          <h2
                            className={`mt-1.5 font-display text-2xl font-bold uppercase leading-tight tracking-[0.01em] sm:text-[26px] ${status === 'FINISHED'
                                ? 'text-[#b5ab97]'
                                : 'text-[#f4efe4]'
                              }`}
                          >
                            <button
                              type="button"
                              onClick={() => onOpenMovieDetail(movie)}
                              className="link-underline-inline text-left hover:text-[#ffc24a]"
                            >
                              {movie.title}
                            </button>
                          </h2>

                          <p className="tabular mt-1 text-xs text-[#a89d87] sm:text-sm">
                            {bottomMetaText}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 sm:shrink-0">
                        <button
                          type="button"
                          onClick={() => handlePrimaryAction(entry)}
                          className={`${status === 'NOW_PLAYING'
                              ? BTN_AMBER
                              : status === 'UPCOMING'
                                ? BTN_ACTIVE_GOLD
                                : BTN_DARK
                            } inline-flex min-h-11 min-w-[148px] flex-1 items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold uppercase tracking-[0.07em] sm:flex-none`}
                        >
                          <span className="relative z-[1] inline-flex items-center gap-1.5">
                            {status === 'UPCOMING' && (
                              <svg
                                aria-hidden="true"
                                width="13"
                                height="13"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                                <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                              </svg>
                            )}
                            {status === 'NOW_PLAYING'
                              ? 'Beli Tiket'
                              : status === 'UPCOMING'
                                ? 'Pengingat Aktif'
                                : 'Lihat Detail'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRemoveBookmark(movie.id)}
                          aria-label={`Hapus ${movie.title} dari bookmark`}
                          title="Hapus dari bookmark"
                          className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded border border-[#332b1c] bg-[#16130e] text-[#c2b8a3] transition-colors hover:border-red-400/60 hover:bg-red-500/10 hover:text-red-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffc24a]"
                        >
                          <svg
                            aria-hidden="true"
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                          >
                            <path d="M18 6 6 18" />
                            <path d="m6 6 12 12" />
                          </svg>
                        </button>
                      </div>
                    </motion.article>
                  )
                })}
              </motion.div>
            ) : (
              <motion.div
                key={`bookmark-view-grid-${statusFilter}`}
                initial={
                  reduced ? { opacity: 1 } : { opacity: 0, y: 10, scale: 0.99 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={
                  reduced
                    ? { opacity: 0, transition: { duration: 0.08 } }
                    : {
                      opacity: 0,
                      y: -6,
                      scale: 0.99,
                      transition: { duration: 0.16, ease: EASE_EXIT },
                    }
                }
                transition={{
                  duration: reduced ? 0.1 : 0.24,
                  ease: EASE_OUT_EXPO,
                }}
                className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4"
              >
                {filteredEntries.map((entry, idx) => {
                  const { movie, status, genres, showtimes, daysUntilRelease } =
                    entry
                  const posterUrl = getTmdbImageUrl(movie.poster_path, 'w342')

                  return (
                    <motion.article
                      key={movie.id}
                      initial={
                        reduced
                          ? { opacity: 1 }
                          : { opacity: 0, y: 10, scale: 0.98 }
                      }
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{
                        duration: reduced ? 0.08 : 0.24,
                        delay: reduced ? 0 : Math.min(idx * 0.03, 0.18),
                        ease: EASE_OUT_EXPO,
                      }}
                      className="group relative flex h-full flex-col justify-between rounded border border-[#2d2518] bg-[#1b1812] p-3 transition-colors duration-200 hover:border-[#c88a1e]"
                    >
                      <div>
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => onOpenMovieDetail(movie)}
                            aria-label={`Buka detail ${movie.title}`}
                            className="block aspect-[2/3] w-full overflow-hidden rounded border border-[#2d2518] bg-[#12100c]"
                          >
                            {posterUrl ? (
                              <img
                                src={posterUrl}
                                alt={`Poster ${movie.title}`}
                                width={342}
                                height={513}
                                loading="lazy"
                                decoding="async"
                                className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${status === 'FINISHED'
                                    ? 'opacity-75 grayscale-[35%]'
                                    : ''
                                  }`}
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center p-4 text-center text-xs text-[#c2b8a3]">
                                Poster belum tersedia
                              </div>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRemoveBookmark(movie.id)}
                            aria-label={`Hapus ${movie.title} dari bookmark`}
                            className="absolute top-2 right-2 inline-flex h-8 w-8 items-center justify-center rounded border border-[#332b1c] bg-[#12100c]/90 text-[#c2b8a3] transition-colors hover:border-red-400/60 hover:bg-red-500/20 hover:text-red-200"
                          >
                            <svg
                              aria-hidden="true"
                              width="13"
                              height="13"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                            >
                              <path d="M18 6 6 18" />
                              <path d="m6 6 12 12" />
                            </svg>
                          </button>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5">
                          {status === 'NOW_PLAYING' ? (
                            <span className="inline-flex items-center rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                              Sedang Tayang
                            </span>
                          ) : status === 'UPCOMING' ? (
                            <span className="inline-flex items-center rounded border border-[#ffc24a]/45 bg-[#2a2110] px-2 py-0.5 text-[10px] font-bold text-[#ffd55a]">
                              Akan Tayang
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded border border-[#3d3424] bg-[#1c1812] px-2 py-0.5 text-[10px] font-semibold text-[#9b907d]">
                              Selesai Tayang
                            </span>
                          )}

                          <span className="tabular text-[11px] text-[#c2b8a3]">
                            {status === 'NOW_PLAYING'
                              ? `${showtimes.length} jadwal`
                              : status === 'UPCOMING' &&
                                daysUntilRelease !== null &&
                                daysUntilRelease > 0
                                ? `${daysUntilRelease} hari lagi`
                                : formatShortIndonesianDate(movie.release_date)}
                          </span>
                        </div>

                        <h2 className="mt-1.5 line-clamp-2 font-display text-xl font-bold uppercase leading-tight text-[#f4efe4]">
                          <button
                            type="button"
                            onClick={() => onOpenMovieDetail(movie)}
                            className="link-underline-inline text-left hover:text-[#ffc24a]"
                          >
                            {movie.title}
                          </button>
                        </h2>

                        {genres && (
                          <p className="mt-1 line-clamp-1 text-xs text-[#a89d87]">
                            {genres}
                          </p>
                        )}
                      </div>

                      <div className="mt-3.5 border-t border-[#2d2518] pt-3">
                        <button
                          type="button"
                          onClick={() => handlePrimaryAction(entry)}
                          className={`${status === 'NOW_PLAYING'
                              ? BTN_AMBER
                              : status === 'UPCOMING'
                                ? BTN_ACTIVE_GOLD
                                : BTN_DARK
                            } inline-flex min-h-10 w-full items-center justify-center px-3 py-1.5 text-xs font-bold uppercase tracking-[0.06em]`}
                        >
                          <span className="relative z-[1]">
                            {status === 'NOW_PLAYING'
                              ? 'Beli Tiket'
                              : status === 'UPCOMING'
                                ? 'Pengingat Aktif'
                                : 'Lihat Detail'}
                          </span>
                        </button>
                      </div>
                    </motion.article>
                  )
                })}
              </motion.div>
            )}
          </AnimatePresence>
        )}

        {/* Footer Summary Bar */}
        {bookmarkedEntries.length > 0 && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#332b1c] pt-5">
            <p className="tabular text-xs text-[#c2b8a3] sm:text-sm">
              Menampilkan {filteredEntries.length} dari{' '}
              {bookmarkedEntries.length} film tersimpan
            </p>

            {counts.FINISHED > 0 ? (
              <button
                type="button"
                onClick={handleRemoveFinished}
                className="inline-flex min-h-11 items-center rounded border border-red-500/45 bg-red-500/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.07em] text-red-300 transition-colors hover:border-red-400 hover:bg-red-500/20 hover:text-red-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
              >
                Hapus Film Selesai ({counts.FINISHED})
              </button>
            ) : (
              <button
                type="button"
                onClick={onGoUpcoming}
                className={`${BTN_DARK} inline-flex min-h-11 items-center px-4 py-2 text-xs font-bold uppercase tracking-[0.07em]`}
              >
                <span className="relative z-[1]">Jelajahi Segera Hadir</span>
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
