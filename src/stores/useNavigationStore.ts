import { create } from 'zustand'
import { smoothScrollToElement, smoothScrollToTop } from '@/hooks/useSmoothScroll'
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

  if (pathname === '/sedang-tayang') {
    return { name: 'home', section: 'sedang-tayang' }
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

  // Normalize legacy hash URL (/#sedang-tayang) to clean path (/sedang-tayang)
  if (hash === '#sedang-tayang') {
    window.history.replaceState({}, '', '/sedang-tayang')
    return { name: 'home', section: 'sedang-tayang' }
  }
  return { name: 'home' }
}

function pushPath(path: string) {
  if (typeof window === 'undefined') return
  if (window.location.pathname !== path || window.location.hash !== '') {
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
    pushPath(section ? `/${section}` : '/')
    set({ route: { name: 'home', section } })
    if (section) {
      window.setTimeout(() => {
        smoothScrollToElement(section)
      }, 60)
    } else {
      smoothScrollToTop(!alreadyHome)
    }
  },
  goUpcoming: () => {
    pushPath('/segera-hadir')
    set({ route: { name: 'upcoming' } })
    smoothScrollToTop(true)
  },
  goStudios: (venueId) => {
    pushPath('/studio')
    set({ route: { name: 'studios', venueId } })
    smoothScrollToTop(true)
  },
  goMovieDetail: (movie) => {
    pushPath(`/film/${movie.id}`)
    set((state) => ({
      activeHeroMovieId: movie.id,
      movieCache: { ...state.movieCache, [movie.id]: movie },
      route: { name: 'movie_detail', movieId: movie.id },
    }))
    smoothScrollToTop(true)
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
    smoothScrollToTop(true)
  },
  syncFromLocation: () => {
    set({ route: parseRouteFromLocation() })
  },
}))
