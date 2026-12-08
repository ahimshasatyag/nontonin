import { useMemo } from 'react'
import { buildShowtimesForMovie } from '@/features/booking/data/localSeed'
import { HomeStudioClassSection } from '@/features/movies/components/HomeStudioClassSection'
import { HomeUpcomingPreviewSection } from '@/features/movies/components/HomeUpcomingPreviewSection'
import { HomeVenueScheduleSection } from '@/features/movies/components/HomeVenueScheduleSection'
import {
  type CatalogMovieEntry,
  MovieCatalogSection,
} from '@/features/movies/components/MovieCatalogSection'
import { ProjectionHallHero } from '@/features/movies/components/ProjectionHallHero'
import { useCatalogStore } from '@/stores/useCatalogStore'
import type { ShowtimeItem } from '@/types/cinema'
import type { TmdbMovieSummary } from '@/types/tmdb'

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

  const allEntries = useMemo<CatalogMovieEntry[]>(() => {
    return nowPlaying.slice(0, 13).map((movie) => ({
      movie,
      showtimes: buildShowtimesForMovie(movie.id),
    }))
  }, [nowPlaying])

  const filteredEntries = useMemo<CatalogMovieEntry[]>(() => {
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

  const featuredSlots = useMemo(() => {
    return allEntries
      .slice(0, 2)
      .filter((entry) => entry.showtimes.length > 0)
      .map((entry) => ({
        movie: entry.movie,
        showtime: entry.showtimes[0],
      }))
  }, [allEntries])

  return (
    <div id="top" className="bg-[#12100c] text-[#f4efe4]">
      <ProjectionHallHero
        featuredSlots={featuredSlots}
        onOpenSeatSelection={onPickShowtime}
      />

      <MovieCatalogSection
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
        isLoading={isLoading}
        onInspectMovie={onOpenMovieDetail}
        onGoUpcoming={onGoUpcoming}
      />
    </div>
  )
}
