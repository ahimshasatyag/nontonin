import { create } from 'zustand'
import type { ShowtimeItem } from '@/types/cinema'
import type { TmdbMovieSummary } from '@/types/tmdb'

export type AppRoute =
  | { name: 'home'; section?: 'sedang-tayang' }
  | { name: 'upcoming' }
  | { name: 'studios'; venueId?: string }
  | { name: 'movie_detail'; movieId: number }
  | { name: 'seat_selection'; movieId: number; showtimeId: string }

interface NavigationState {
  route: AppRoute
  activeHeroMovieId: number | null
  movieCache: Record<number, TmdbMovieSummary>
  showtimeCache: Record<string, ShowtimeItem>
  setActiveHeroMovieId: (movieId: number | null) => void
  cacheMovies: (movies: TmdbMovieSummary[]) => void
  cacheShowtime: (showtime: ShowtimeItem) => void
  goHome: (section?: 'sedang-tayang') => void
  goUpcoming: () => void
  goStudios: (venueId?: string) => void
  goMovieDetail: (movie: TmdbMovieSummary) => void
  goSeatSelection: (movie: TmdbMovieSummary, showtime: ShowtimeItem) => void
  syncFromLocation: () => void
}

function parseRouteFromLocation(): AppRoute {
  if (typeof window === 'undefined') return { name: 'home' }
  const { pathname, hash } = window.location

  if (pathname === '/segera-hadir') {
    return { name: 'upcoming' }
  }

  if (pathname === '/studio') {
    return { name: 'studios' }
  }

  const filmMatch = pathname.match(/^\/film\/(\d+)$/)
  if (filmMatch) {
    return { name: 'movie_detail', movieId: Number(filmMatch[1]) }
  }

  const seatMatch = pathname.match(/^\/kursi\/(\d+)\/([^/]+)$/)
  if (seatMatch) {
    return {
      name: 'seat_selection',
      movieId: Number(seatMatch[1]),
      showtimeId: decodeURIComponent(seatMatch[2]),
    }
  }

  if (hash === '#sedang-tayang') {
    return { name: 'home', section: 'sedang-tayang' }
  }
  return { name: 'home' }
}

function pushPath(path: string) {
  if (typeof window === 'undefined') return
  if (window.location.pathname + window.location.hash !== path) {
    window.history.pushState({}, '', path)
  }
}

export const useNavigationStore = create<NavigationState>((set, get) => ({
  route: parseRouteFromLocation(),
  activeHeroMovieId: null,
  movieCache: {},
  showtimeCache: {},
  setActiveHeroMovieId: (activeHeroMovieId) => set({ activeHeroMovieId }),
  cacheMovies: (movies) =>
    set((state) => {
      const next = { ...state.movieCache }
      for (const m of movies) next[m.id] = m
      return { movieCache: next }
    }),
  cacheShowtime: (showtime) =>
    set((state) => ({
      showtimeCache: { ...state.showtimeCache, [showtime.id]: showtime },
    })),
  goHome: (section) => {
    const alreadyHome = get().route.name === 'home'
    pushPath(section ? `/#${section}` : '/')
    set({ route: { name: 'home', section } })
    if (section) {
      window.setTimeout(() => {
        document
          .getElementById(section)
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 60)
    } else {
      window.scrollTo({ top: 0, behavior: alreadyHome ? 'smooth' : 'instant' })
    }
  },
  goUpcoming: () => {
    pushPath('/segera-hadir')
    set({ route: { name: 'upcoming' } })
    window.scrollTo({ top: 0, behavior: 'instant' })
  },
  goStudios: (venueId) => {
    pushPath('/studio')
    set({ route: { name: 'studios', venueId } })
    window.scrollTo({ top: 0, behavior: 'instant' })
  },
  goMovieDetail: (movie) => {
    pushPath(`/film/${movie.id}`)
    set((state) => ({
      activeHeroMovieId: movie.id,
      movieCache: { ...state.movieCache, [movie.id]: movie },
      route: { name: 'movie_detail', movieId: movie.id },
    }))
    window.scrollTo({ top: 0, behavior: 'instant' })
  },
  goSeatSelection: (movie, showtime) => {
    pushPath(`/kursi/${movie.id}/${encodeURIComponent(showtime.id)}`)
    set((state) => ({
      movieCache: { ...state.movieCache, [movie.id]: movie },
      showtimeCache: { ...state.showtimeCache, [showtime.id]: showtime },
      route: {
        name: 'seat_selection',
        movieId: movie.id,
        showtimeId: showtime.id,
      },
    }))
    window.scrollTo({ top: 0, behavior: 'instant' })
  },
  syncFromLocation: () => {
    set({ route: parseRouteFromLocation() })
  },
}))
