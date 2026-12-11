import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { buildShowtimesForMovie } from '@/features/cinema-3d/data/localSeed'
import {
  CinematicShowcaseHero,
  type ShowcaseMovieEntry,
} from '@/features/movies/components/CinematicShowcaseHero'
import { useCatalogStore } from '@/features/movies/store/useCatalogStore'
import type { ShowtimeItem } from '@/types/cinema'
import type { TmdbMovieSummary } from '@/types/tmdb'

const HomeVenueScheduleSection = lazy(() =>
  import('@/features/movies/components/HomeVenueScheduleSection').then((m) => ({
    default: m.HomeVenueScheduleSection,
  })),
)
const HomeStudioClassSection = lazy(() =>
  import('@/features/movies/components/HomeStudioClassSection').then((m) => ({
    default: m.HomeStudioClassSection,
  })),
)
const HomeUpcomingPreviewSection = lazy(() =>
  import('@/features/upcoming/components/HomeUpcomingPreviewSection').then(
    (m) => ({
      default: m.HomeUpcomingPreviewSection,
    }),
  ),
)

interface HomePageProps {
  nowPlaying: TmdbMovieSummary[]
  upcoming: TmdbMovieSummary[]
  isLoading: boolean
  errorMessage: string | null
  onRetry: () => void
  onOpenMovieDetail: (movie: TmdbMovieSummary) => void
  onPickShowtime: (movie: TmdbMovieSummary, showtime: ShowtimeItem) => void
  onGoUpcoming: () => void
  onGoStudios: () => void
}

export function HomePage({
  nowPlaying,
  upcoming,
  isLoading,
  errorMessage,
  onRetry,
  onOpenMovieDetail,
  onPickShowtime,
  onGoUpcoming,
  onGoStudios,
}: HomePageProps) {
  const studioFilter = useCatalogStore((s) => s.studioFilter)
  const searchQuery = useCatalogStore((s) => s.searchQuery)
  const setStudioFilter = useCatalogStore((s) => s.setStudioFilter)
  const setSearchQuery = useCatalogStore((s) => s.setSearchQuery)
  const [mountBelowFold, setMountBelowFold] = useState(false)
  const belowFoldSentinelRef = useRef<HTMLDivElement | null>(null)

  // Defer below-the-fold lazy chunks until the user scrolls near them or the
  // main hero finishes settling, so secondary bundles never compete with LCP.
  useEffect(() => {
    if (mountBelowFold || nowPlaying.length === 0) return
    const el = belowFoldSentinelRef.current
    let observer: IntersectionObserver | null = null
    if (el && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry?.isIntersecting) {
            setMountBelowFold(true)
            observer?.disconnect()
          }
        },
        { rootMargin: '240px 0px' },
      )
      observer.observe(el)
    }
    const timer = window.setTimeout(() => setMountBelowFold(true), 2200)
    return () => {
      window.clearTimeout(timer)
      observer?.disconnect()
    }
  }, [mountBelowFold, nowPlaying.length])

  const allEntries = useMemo<ShowcaseMovieEntry[]>(() => {
    return nowPlaying.slice(0, 13).map((movie) => ({
      movie,
      showtimes: buildShowtimesForMovie(movie.id),
    }))
  }, [nowPlaying])

  const filteredEntries = useMemo<ShowcaseMovieEntry[]>(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase()
    return allEntries
      .map((entry) => {
        const matchingShowtimes =
          studioFilter === 'ALL'
            ? entry.showtimes
            : entry.showtimes.filter((slot) => slot.studioType === studioFilter)
        return {
          movie: entry.movie,
          showtimes: matchingShowtimes,
        }
      })
      .filter((entry) => {
        if (entry.showtimes.length === 0) return false
        if (!normalizedQuery) return true
        return (
          entry.movie.title.toLowerCase().includes(normalizedQuery) ||
          entry.movie.original_title.toLowerCase().includes(normalizedQuery)
        )
      })
  }, [allEntries, studioFilter, searchQuery])

  return (
    <div id="top" className="bg-[#12100c] text-[#f4efe4]">
      <CinematicShowcaseHero
        entries={filteredEntries}
        totalBeforeFilter={allEntries.length}
        studioFilter={studioFilter}
        searchQuery={searchQuery}
        isLoading={isLoading}
        errorMessage={errorMessage}
        onResetFilters={() => {
          setStudioFilter('ALL')
          setSearchQuery('')
        }}
        onRetry={onRetry}
        onOpenMovieDetail={onOpenMovieDetail}
        onPickShowtime={onPickShowtime}
      />

      <div ref={belowFoldSentinelRef}>
        {mountBelowFold ? (
          <Suspense fallback={<div className="min-h-[680px] bg-[#12100c]" />}>
            <HomeVenueScheduleSection
              nowPlaying={nowPlaying}
              isLoading={isLoading}
              onOpenMovieDetail={onOpenMovieDetail}
              onPickShowtime={onPickShowtime}
              onGoStudios={onGoStudios}
            />

            <HomeStudioClassSection
              onFilterByStudio={(studioType) => {
                setStudioFilter(studioType)
                document
                  .getElementById('sedang-tayang')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }}
              onGoStudios={onGoStudios}
            />

            <HomeUpcomingPreviewSection
              movies={upcoming}
              isLoading={isLoading && upcoming.length === 0}
              onInspectMovie={onOpenMovieDetail}
              onGoUpcoming={onGoUpcoming}
            />
          </Suspense>
        ) : (
          <div className="min-h-[680px] bg-[#12100c]" />
        )}
      </div>
    </div>
  )
}
