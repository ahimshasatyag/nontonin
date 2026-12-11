import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { EASE_EXIT, EASE_OUT_EXPO, Reveal } from '@/components/motion/Reveal'
import { BootSplash } from '@/components/BootSplash'
import { buildShowtimesForMovie } from '@/features/cinema-3d/data/localSeed'
import { StickyNavbar } from '@/components/navbar/StickyNavbar'
import { HomePage } from '@/features/movies/pages/HomePage'
import { smoothScrollToElement, useSmoothScroll } from '@/hooks/useSmoothScroll'
import {
  getNowPlayingEnOverviews,
  getNowPlayingMovies,
  getUpcomingMovies,
} from '@/lib/tmdb'
import { type StudioFilter, useCatalogStore } from '@/features/movies/store/useCatalogStore'
import { useAuthStore } from '@/stores/useAuthStore'
import { useNavigationStore } from '@/stores/useNavigationStore'
import type { TmdbMovieSummary } from '@/types/tmdb'

const LoginModalDialog = lazy(() =>
  import('@/features/auth/components/LoginModalDialog').then((m) => ({
    default: m.LoginModalDialog,
  })),
)
const AccountPage = lazy(() =>
  import('@/features/account/pages/AccountPage').then((m) => ({
    default: m.AccountPage,
  })),
)
const BookmarkPage = lazy(() =>
  import('@/features/bookmarks/pages/BookmarkPage').then((m) => ({
    default: m.BookmarkPage,
  })),
)
const SeatSelectionPage = lazy(() =>
  import('@/features/cinema-3d/pages/SeatSelectionPage').then((m) => ({
    default: m.SeatSelectionPage,
  })),
)
const StudiosPage = lazy(() =>
  import('@/features/studios/pages/StudiosPage').then((m) => ({
    default: m.StudiosPage,
  })),
)
const MovieDetailPage = lazy(() =>
  import('@/features/movies/pages/MovieDetailPage').then((m) => ({
    default: m.MovieDetailPage,
  })),
)
const UpcomingPage = lazy(() =>
  import('@/features/upcoming/pages/UpcomingPage').then((m) => ({
    default: m.UpcomingPage,
  })),
)
const PaymentPage = lazy(() =>
  import('@/features/payment/pages/PaymentPage').then((m) => ({
    default: m.PaymentPage,
  })),
)
const TicketPrintPage = lazy(() =>
  import('@/features/ticket/pages/TicketPrintPage').then((m) => ({
    default: m.TicketPrintPage,
  })),
)

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[65vh] items-center justify-center bg-[#12100c] px-5 pt-24 text-xs font-bold uppercase tracking-[0.12em] text-[#c2b8a3]"
    >
      Memuat halaman...
    </div>
  )
}

export function App() {
  useSmoothScroll()
  const [nowPlaying, setNowPlaying] = useState<TmdbMovieSummary[]>([])
  const [upcoming, setUpcoming] = useState<TmdbMovieSummary[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [bootProgress, setBootProgress] = useState(8)
  const [bootDone, setBootDone] = useState(false)
  const [loginModalOpen, setLoginModalOpen] = useState(false)
  const [hasOpenedLogin, setHasOpenedLogin] = useState(false)
  const reduced = useReducedMotion()

  const openLoginModal = useCallback(() => {
    setHasOpenedLogin(true)
    setLoginModalOpen(true)
  }, [])

  const authUser = useAuthStore((s) => s.user)
  const hydrateAuth = useAuthStore((s) => s.hydrate)
  const signOut = useAuthStore((s) => s.signOut)

  useEffect(() => {
    void hydrateAuth()
  }, [hydrateAuth])

  const route = useNavigationStore((s) => s.route)
  const movieCache = useNavigationStore((s) => s.movieCache)
  const showtimeCache = useNavigationStore((s) => s.showtimeCache)
  const paymentSession = useNavigationStore((s) => s.paymentSession)
  const cacheMovies = useNavigationStore((s) => s.cacheMovies)
  const goHome = useNavigationStore((s) => s.goHome)
  const goUpcoming = useNavigationStore((s) => s.goUpcoming)
  const goStudios = useNavigationStore((s) => s.goStudios)
  const goBookmarks = useNavigationStore((s) => s.goBookmarks)
  const goAccount = useNavigationStore((s) => s.goAccount)
  const goMovieDetail = useNavigationStore((s) => s.goMovieDetail)
  const goSeatSelection = useNavigationStore((s) => s.goSeatSelection)
  const goPayment = useNavigationStore((s) => s.goPayment)
  const goPaymentByBookingId = useNavigationStore((s) => s.goPaymentByBookingId)
  const goTicket = useNavigationStore((s) => s.goTicket)
  const syncFromLocation = useNavigationStore((s) => s.syncFromLocation)

  useEffect(() => {
    const onPopState = () => syncFromLocation()
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [syncFromLocation])

  // Scroll smoothly to /sedang-tayang section on direct URL visit or browser history navigation
  useEffect(() => {
    if (!bootDone) return
    if (route.name === 'home' && route.section) {
      const targetId = route.section
      const timer = window.setTimeout(() => {
        smoothScrollToElement(targetId)
      }, 60)
      return () => window.clearTimeout(timer)
    }
  }, [bootDone, route])

  const loadMovies = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true)
      setErrorMessage(null)
      try {
        const [playingList, upcomingList] = await Promise.all([
          getNowPlayingMovies(signal),
          getUpcomingMovies(signal),
        ])
        setNowPlaying(playingList)
        setUpcoming(upcomingList)
        cacheMovies([...playingList, ...upcomingList])

        if (playingList.some((m) => !m.overview?.trim())) {
          getNowPlayingEnOverviews(signal)
            .then((enMap) => {
              if (signal?.aborted) return
              const merged = playingList.map((m) =>
                m.overview?.trim()
                  ? m
                  : { ...m, overview: enMap.get(m.id) ?? m.overview },
              )
              setNowPlaying(merged)
              cacheMovies(merged)
            })
            .catch(() => {
              // Optional fallback only
            })
        }
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Terjadi kesalahan saat memuat daftar film.',
        )
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false)
        }
      }
    },
    [cacheMovies],
  )

  useEffect(() => {
    const controller = new AbortController()
    void loadMovies(controller.signal)
    return () => controller.abort()
  }, [loadMovies])

  useEffect(() => {
    if (bootDone) return
    setBootProgress((p) => (p < 10 ? 10 : p))

    if (typeof document !== 'undefined' && 'fonts' in document) {
      void (document as Document & { fonts: FontFaceSet }).fonts.ready
        .then(() => {
          setBootProgress((p) => (p < 38 ? 38 : p))
        })
        .catch(() => {
          setBootProgress((p) => (p < 38 ? 38 : p))
        })
    }

    // Smooth simulated target: frequent small ticks; BootSplash eases display.
    const id = window.setInterval(() => {
      setBootProgress((p) => {
        if (p >= 92) return p
        const remaining = 92 - p
        const step = Math.max(0.22, remaining * 0.035)
        return Math.min(92, Number((p + step).toFixed(3)))
      })
    }, 60)

    return () => window.clearInterval(id)
  }, [bootDone])

  useEffect(() => {
    if (bootDone || isLoading) return
    setBootProgress(100)
    // Dismiss BootSplash promptly once initial catalog resolves to minimize LCP delay.
    const settleMs = reduced ? 0 : 90
    const id = window.setTimeout(() => setBootDone(true), settleMs)
    return () => window.clearTimeout(id)
  }, [bootDone, isLoading, reduced])

  const catalogQuery = useCatalogStore((s) => s.searchQuery)
  const catalogStudio = useCatalogStore((s) => s.studioFilter)
  const setCatalogQuery = useCatalogStore((s) => s.setSearchQuery)
  const setCatalogStudio = useCatalogStore((s) => s.setStudioFilter)

  const handleApplyCatalogFilter = (query: string, studio: StudioFilter) => {
    setCatalogQuery(query)
    setCatalogStudio(studio)
    goHome('sedang-tayang')
  }

  const routeKey =
    route.name === 'movie_detail'
      ? `movie-${route.movieId}`
      : route.name === 'seat_selection'
        ? `seat-${route.movieId}-${route.showtimeId}`
        : route.name === 'payment'
          ? `payment-${route.bookingId}`
          : route.name === 'ticket'
            ? `ticket-${route.bookingId ?? 'preview'}`
            : route.name

  const activeSeatMovie =
    route.name === 'seat_selection'
      ? (movieCache[route.movieId] ??
        nowPlaying.find((m) => m.id === route.movieId) ??
        upcoming.find((m) => m.id === route.movieId) ??
        null)
      : null

  const activeSeatShowtime =
    route.name === 'seat_selection'
      ? (showtimeCache[route.showtimeId] ??
        buildShowtimesForMovie(route.movieId).find(
          (s) => s.id === route.showtimeId,
        ) ??
        null)
      : null

  return (
    <div className="flex min-h-screen flex-col bg-[#12100c] text-[#f4efe4]">
      <AnimatePresence>{!bootDone ? <BootSplash progress={bootProgress} /> : null}</AnimatePresence>
      <div className="print:hidden">
        <StickyNavbar
          route={route}
          nowPlaying={nowPlaying}
          upcoming={upcoming}
          isLoading={isLoading}
          catalogQuery={catalogQuery}
          catalogStudio={catalogStudio}
          authUser={authUser}
          isLoginOpen={loginModalOpen}
          onOpenLogin={openLoginModal}
          onOpenAccountPage={goAccount}
          onOpenBookmarks={goBookmarks}
          onLogout={signOut}
          onGoHome={goHome}
          onGoUpcoming={() => goUpcoming()}
          onGoStudios={() => goStudios()}
          onOpenMovieDetail={goMovieDetail}
          onPickShowtime={goSeatSelection}
          onApplyCatalogFilter={handleApplyCatalogFilter}
        />
      </div>

      {hasOpenedLogin && (
        <Suspense fallback={null}>
          <LoginModalDialog
            isOpen={loginModalOpen}
            onClose={() => setLoginModalOpen(false)}
          />
        </Suspense>
      )}

      <main className="flex-1">
        {route.name === 'home' ? (
          <HomePage
            nowPlaying={nowPlaying}
            upcoming={upcoming}
            isLoading={isLoading}
            errorMessage={errorMessage}
            onRetry={() => void loadMovies()}
            onOpenMovieDetail={goMovieDetail}
            onPickShowtime={goSeatSelection}
            onGoUpcoming={() => goUpcoming()}
            onGoStudios={() => goStudios()}
          />
        ) : route.name === 'movie_detail' ? (
          <Suspense fallback={<RouteLoadingFallback />}>
            <MovieDetailPage
              key={`movie-${route.movieId}`}
              movieId={route.movieId}
              initialMovie={
                movieCache[route.movieId] ??
                nowPlaying.find((m) => m.id === route.movieId) ??
                upcoming.find((m) => m.id === route.movieId)
              }
              onBack={() => goHome()}
              onPickShowtime={goSeatSelection}
              onGoStudios={() => goStudios()}
            />
          </Suspense>
        ) : (
          <Suspense fallback={<RouteLoadingFallback />}>
            <AnimatePresence mode="wait">
            <motion.div
              key={routeKey}
              initial={reduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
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
              transition={{
                duration: reduced ? 0.1 : 0.24,
                ease: EASE_OUT_EXPO,
              }}
            >
              {route.name === 'upcoming' && (
                <UpcomingPage
                  movies={upcoming}
                  isLoading={isLoading}
                  errorMessage={errorMessage}
                  initialReminderFilter={route.onlySaved ? 'SAVED' : 'ALL'}
                  onRetry={() => void loadMovies()}
                  onOpenMovieDetail={goMovieDetail}
                  onGoHome={() => goHome('sedang-tayang')}
                  onRequireLogin={openLoginModal}
                />
              )}

              {route.name === 'studios' && (
                <StudiosPage
                  nowPlaying={nowPlaying}
                  onOpenMovieDetail={goMovieDetail}
                  onPickShowtime={goSeatSelection}
                />
              )}

              {route.name === 'bookmarks' && (
                <BookmarkPage
                  upcoming={upcoming}
                  nowPlaying={nowPlaying}
                  movieCache={movieCache}
                  isLoading={isLoading}
                  onOpenMovieDetail={goMovieDetail}
                  onPickShowtime={goSeatSelection}
                  onGoUpcoming={() => goUpcoming()}
                  onGoHome={() => goHome('sedang-tayang')}
                />
              )}

              {route.name === 'account' && (
                <AccountPage
                  onOpenLogin={openLoginModal}
                  onGoHome={() => goHome('sedang-tayang')}
                  onOpenPaymentByBookingId={goPaymentByBookingId}
                />
              )}

              {route.name === 'seat_selection' && (
                <SeatSelectionPage
                  movie={activeSeatMovie}
                  showtime={activeSeatShowtime}
                  onChangeShowtime={goSeatSelection}
                  onBackToDetail={() => {
                    if (activeSeatMovie) {
                      goMovieDetail(activeSeatMovie)
                    } else {
                      goHome('sedang-tayang')
                    }
                  }}
                  onProceedToPayment={goPayment}
                />
              )}

              {route.name === 'payment' && (
                <PaymentPage
                  session={
                    paymentSession?.bookingId === route.bookingId
                      ? paymentSession
                      : null
                  }
                  bookingId={route.bookingId}
                  onBackToSeats={() => {
                    if (paymentSession?.movie && paymentSession?.showtime) {
                      goSeatSelection(
                        paymentSession.movie,
                        paymentSession.showtime,
                      )
                    } else {
                      goHome('sedang-tayang')
                    }
                  }}
                  onGoHome={() => goHome('sedang-tayang')}
                  onOpenLogin={openLoginModal}
                  onOpenTicket={goTicket}
                />
              )}

              {route.name === 'ticket' && (
                <TicketPrintPage
                  bookingId={route.bookingId}
                  paymentSession={paymentSession}
                  onBack={() => {
                    if (route.bookingId) {
                      if (paymentSession?.bookingId === route.bookingId) {
                        goPayment(paymentSession)
                      } else {
                        goPaymentByBookingId(route.bookingId)
                      }
                    } else if (window.history.length > 1) {
                      window.history.back()
                    } else {
                      goHome('sedang-tayang')
                    }
                  }}
                />
              )}
            </motion.div>
          </AnimatePresence>
          </Suspense>
        )}
      </main>

      <footer className="border-t border-[#2d2518] bg-[#0d0b08] text-[#f4efe4] print:hidden">
        <Reveal
          y={16}
          className="mx-auto max-w-[1380px] px-5 py-9 md:px-10 md:py-10"
        >
          <div className="flex flex-col justify-between gap-7 md:flex-row md:items-center">
            {/* Brand Summary */}
            <div className="max-w-[44ch]">
              <button
                type="button"
                onClick={() => goHome()}
                className="group inline-flex items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffc24a]"
              >
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#3b311f] bg-[#16120c] p-1.5 transition-colors duration-200 group-hover:border-[#ffc24a]/70">
                  <img
                    src="/logo.png"
                    alt="Logo Nontonin"
                    width={24}
                    height={24}
                    loading="lazy"
                    className="h-6 w-6 object-contain"
                  />
                </span>
                <div>
                  <span className="block font-display text-2xl font-extrabold uppercase leading-none tracking-[0.04em] text-[#f4efe4] transition-colors group-hover:text-[#ffd55a]">
                    Nontonin
                  </span>
                  <span className="mt-1 block text-[11px] font-semibold uppercase tracking-[0.09em] text-[#e5a32b]">
                    Jadwal Bioskop
                  </span>
                </div>
              </button>

              <p className="mt-3 text-sm leading-relaxed text-[#c2b8a3]">
                Cek film sedang tayang dan segera hadir favorit Anda.
              </p>
            </div>

            {/* Balanced Horizontal Jelajah Navigation */}
            <nav
              aria-label="Navigasi utama bawah"
              className="flex flex-col gap-2 md:items-end"
            >
              <h2 className="text-[11px] font-bold uppercase tracking-[0.09em] text-[#e5a32b]">
                Jelajah
              </h2>
              <ul className="flex flex-wrap items-center gap-x-7 gap-y-2 text-xs font-bold uppercase tracking-[0.07em]">
                <li>
                  <button
                    type="button"
                    aria-current={route.name === 'home' ? 'page' : undefined}
                    onClick={() => goHome('sedang-tayang')}
                    className={`link-underline-smooth inline-flex min-h-10 items-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffc24a] ${route.name === 'home'
                      ? 'text-[#ffd55a]'
                      : 'text-[#e4dccb] hover:text-[#ffd55a]'
                      }`}
                  >
                    Sedang Tayang
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    aria-current={route.name === 'upcoming' ? 'page' : undefined}
                    onClick={() => goUpcoming()}
                    className={`link-underline-smooth inline-flex min-h-10 items-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffc24a] ${route.name === 'upcoming'
                      ? 'text-[#ffd55a]'
                      : 'text-[#e4dccb] hover:text-[#ffd55a]'
                      }`}
                  >
                    Segera Hadir
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    aria-current={route.name === 'studios' ? 'page' : undefined}
                    onClick={() => goStudios()}
                    className={`link-underline-smooth inline-flex min-h-10 items-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffc24a] ${route.name === 'studios'
                      ? 'text-[#ffd55a]'
                      : 'text-[#e4dccb] hover:text-[#ffd55a]'
                      }`}
                  >
                    Studio & Lokasi
                  </button>
                </li>
              </ul>
            </nav>
          </div>

          {/* Balanced Bottom Meta Row */}
          <div className="mt-7 flex flex-col justify-between gap-2 border-t border-[#262015] pt-5 text-xs text-[#a89d87] sm:flex-row sm:items-center">
            <p>© {new Date().getFullYear()} Nontonin</p>
            <p>Katalog film dan poster didukung oleh TMDB.</p>
          </div>
        </Reveal>
      </footer>
    </div>
  )
}

export default App
