import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { EASE_EXIT, EASE_OUT_EXPO, Reveal } from '@/components/motion/Reveal'
import { BootSplash } from '@/components/BootSplash'
import { LoginModalDialog } from '@/features/auth/components/LoginModalDialog'
import { buildShowtimesForMovie } from '@/features/booking/data/localSeed'
import { SeatSelectionPage } from '@/features/booking/pages/SeatSelectionPage'
import { StudiosPage } from '@/features/booking/pages/StudiosPage'
import { StickyNavbar } from '@/features/movies/components/StickyNavbar'
import { HomePage } from '@/features/movies/pages/HomePage'
import { MovieDetailPage } from '@/features/movies/pages/MovieDetailPage'
import { UpcomingPage } from '@/features/movies/pages/UpcomingPage'
import { PaymentPage } from '@/features/payment/pages/PaymentPage'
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

export function App() {
  useSmoothScroll()
  const [nowPlaying, setNowPlaying] = useState<TmdbMovieSummary[]>([])
  const [upcoming, setUpcoming] = useState<TmdbMovieSummary[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [bootProgress, setBootProgress] = useState(8)
  const [bootDone, setBootDone] = useState(false)
  const [loginModalOpen, setLoginModalOpen] = useState(false)
  const bootStartedAtRef = useRef<number>(Date.now())
  const reduced = useReducedMotion()

  const authUser = useAuthStore((s) => s.user)
  const hydrateAuth = useAuthStore((s) => s.hydrate)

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
  const goMovieDetail = useNavigationStore((s) => s.goMovieDetail)
  const goSeatSelection = useNavigationStore((s) => s.goSeatSelection)
  const goPayment = useNavigationStore((s) => s.goPayment)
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
    const minVisibleMs = reduced ? 0 : 900
    const elapsed = Date.now() - bootStartedAtRef.current
    const remaining = Math.max(0, minVisibleMs - elapsed)
    // Let the progress lerp visibly reach 100% before fading out.
    const settleMs = reduced ? 0 : 360
    const id = window.setTimeout(() => setBootDone(true), remaining + settleMs)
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
      <StickyNavbar
        route={route}
        nowPlaying={nowPlaying}
        upcoming={upcoming}
        isLoading={isLoading}
        catalogQuery={catalogQuery}
        catalogStudio={catalogStudio}
        authUser={authUser}
        isLoginOpen={loginModalOpen}
        onOpenLogin={() => setLoginModalOpen(true)}
        onGoHome={goHome}
        onGoUpcoming={goUpcoming}
        onGoStudios={() => goStudios()}
        onOpenMovieDetail={goMovieDetail}
        onPickShowtime={goSeatSelection}
        onApplyCatalogFilter={handleApplyCatalogFilter}
      />

      <LoginModalDialog
        isOpen={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
      />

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
            onGoUpcoming={goUpcoming}
            onGoStudios={() => goStudios()}
          />
        ) : route.name === 'movie_detail' ? (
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
        ) : (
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
                  onRetry={() => void loadMovies()}
                  onOpenMovieDetail={goMovieDetail}
                  onGoHome={() => goHome('sedang-tayang')}
                />
              )}

              {route.name === 'studios' && (
                <StudiosPage
                  nowPlaying={nowPlaying}
                  onOpenMovieDetail={goMovieDetail}
                  onPickShowtime={goSeatSelection}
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
                />
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </main>

      <footer className="border-t border-[#332b1c] bg-[#0e0c09]">
        <Reveal
          y={18}
          className="mx-auto flex max-w-[1380px] flex-col justify-between gap-4 px-5 py-7 md:flex-row md:items-center md:px-10"
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex h-8 w-8 items-center justify-center border border-[#3b311f] bg-[#12100c] p-1">
              <img
                src="/logo.png"
                alt="Logo Nontonin"
                width={22}
                height={22}
                loading="lazy"
                className="h-5 w-5 object-contain"
              />
            </span>
            <p className="text-xs text-[#c2b8a3]">
              Informasi jadwal bioskop & film
            </p>
          </div>

          <nav
            aria-label="Tautan bawah"
            className="flex flex-wrap gap-6 text-xs font-bold uppercase tracking-[0.07em] text-[#d7cfbf]"
          >
            <button
              type="button"
              onClick={() => goHome('sedang-tayang')}
              className="link-underline-smooth py-0.5 hover:text-[#ffc24a]"
            >
              Sedang Tayang
            </button>
            <button
              type="button"
              onClick={goUpcoming}
              className="link-underline-smooth py-0.5 hover:text-[#ffc24a]"
            >
              Segera Hadir
            </button>
            <button
              type="button"
              onClick={() => goStudios()}
              className="link-underline-smooth py-0.5 hover:text-[#ffc24a]"
            >
              Studio
            </button>
          </nav>
        </Reveal>
      </footer>
    </div>
  )
}

export default App
