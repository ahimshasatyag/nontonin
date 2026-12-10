import { create } from 'zustand'
import { smoothScrollToElement, smoothScrollToTop } from '@/hooks/useSmoothScroll'
import type { ShowtimeItem } from '@/types/cinema'
import type { PaymentSessionContext } from '@/types/payment'
import type { TmdbMovieSummary } from '@/types/tmdb'

const PAYMENT_SESSION_KEY = 'nontonin:payment-session:v1'

function readStoredPaymentSession(): PaymentSessionContext | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(PAYMENT_SESSION_KEY)
    if (!raw) return null
    return JSON.parse(raw) as PaymentSessionContext
  } catch {
    return null
  }
}

function writeStoredPaymentSession(session: PaymentSessionContext | null) {
  if (typeof window === 'undefined') return
  try {
    if (!session) {
      window.sessionStorage.removeItem(PAYMENT_SESSION_KEY)
    } else {
      window.sessionStorage.setItem(
        PAYMENT_SESSION_KEY,
        JSON.stringify(session),
      )
    }
  } catch {
    // Ignore storage quota errors
  }
}

export type AppRoute =
  | { name: 'home'; section?: 'sedang-tayang' }
  | { name: 'upcoming'; onlySaved?: boolean }
  | { name: 'studios'; venueId?: string }
  | { name: 'bookmarks' }
  | { name: 'account' }
  | { name: 'movie_detail'; movieId: number }
  | { name: 'seat_selection'; movieId: number; showtimeId: string }
  | { name: 'payment'; bookingId: string }
  | { name: 'ticket'; bookingId?: string }

interface NavigationState {
  route: AppRoute
  activeHeroMovieId: number | null
  movieCache: Record<number, TmdbMovieSummary>
  showtimeCache: Record<string, ShowtimeItem>
  paymentSession: PaymentSessionContext | null
  setActiveHeroMovieId: (movieId: number | null) => void
  cacheMovies: (movies: TmdbMovieSummary[]) => void
  cacheShowtime: (showtime: ShowtimeItem) => void
  goHome: (section?: 'sedang-tayang') => void
  goUpcoming: (options?: { onlySaved?: boolean }) => void
  goStudios: (venueId?: string) => void
  goBookmarks: () => void
  goAccount: () => void
  goMovieDetail: (movie: TmdbMovieSummary) => void
  goSeatSelection: (movie: TmdbMovieSummary, showtime: ShowtimeItem) => void
  goPayment: (session: PaymentSessionContext) => void
  goPaymentByBookingId: (bookingId: string) => void
  goTicket: (bookingId?: string) => void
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

  if (pathname === '/bookmark') {
    return { name: 'bookmarks' }
  }

  if (pathname === '/akun') {
    return { name: 'account' }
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

  const paymentMatch = pathname.match(/^\/pembayaran\/([^/]+)$/)
  if (paymentMatch) {
    return {
      name: 'payment',
      bookingId: decodeURIComponent(paymentMatch[1]),
    }
  }

  if (pathname === '/tiket' || pathname === '/ticket') {
    return { name: 'ticket' }
  }

  const ticketMatch = pathname.match(/^\/(?:tiket|ticket)\/([^/]+)$/)
  if (ticketMatch) {
    return {
      name: 'ticket',
      bookingId: decodeURIComponent(ticketMatch[1]),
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
  paymentSession: readStoredPaymentSession(),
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
  goUpcoming: (options) => {
    pushPath('/segera-hadir')
    set({
      route: {
        name: 'upcoming',
        onlySaved: Boolean(options?.onlySaved),
      },
    })
    smoothScrollToTop(true)
  },
  goStudios: (venueId) => {
    pushPath('/studio')
    set({ route: { name: 'studios', venueId } })
    smoothScrollToTop(true)
  },
  goBookmarks: () => {
    pushPath('/bookmark')
    set({ route: { name: 'bookmarks' } })
    smoothScrollToTop(true)
  },
  goAccount: () => {
    pushPath('/akun')
    set({ route: { name: 'account' } })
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
  goPayment: (session) => {
    writeStoredPaymentSession(session)
    pushPath(`/pembayaran/${encodeURIComponent(session.bookingId)}`)
    set({
      paymentSession: session,
      route: { name: 'payment', bookingId: session.bookingId },
    })
    smoothScrollToTop(true)
  },
  goPaymentByBookingId: (bookingId) => {
    pushPath(`/pembayaran/${encodeURIComponent(bookingId)}`)
    set({
      route: { name: 'payment', bookingId },
    })
    smoothScrollToTop(true)
  },
  goTicket: (bookingId) => {
    pushPath(bookingId ? `/tiket/${encodeURIComponent(bookingId)}` : '/tiket')
    set({
      route: { name: 'ticket', bookingId },
    })
    smoothScrollToTop(true)
  },
  syncFromLocation: () => {
    set({ route: parseRouteFromLocation() })
  },
}))
