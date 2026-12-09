import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
} from 'motion/react'
import nontoninLogo from '@/assets/nontonin_logo.jpg'
import { EASE_EXIT, EASE_OUT_EXPO } from '@/components/motion/Reveal'
import { NavbarSearchDropdown } from '@/features/movies/components/NavbarSearchDropdown'
import type { StudioFilter } from '@/features/movies/store/useCatalogStore'
import type { AppRoute } from '@/stores/useNavigationStore'
import type { ShowtimeItem } from '@/types/cinema'
import type { TmdbMovieSummary } from '@/types/tmdb'

interface StickyNavbarProps {
  route: AppRoute
  nowPlaying: TmdbMovieSummary[]
  upcoming: TmdbMovieSummary[]
  isLoading: boolean
  catalogQuery: string
  catalogStudio: StudioFilter
  onGoHome: (section?: 'sedang-tayang') => void
  onGoUpcoming: () => void
  onGoStudios: () => void
  onOpenMovieDetail: (movie: TmdbMovieSummary) => void
  onPickShowtime: (movie: TmdbMovieSummary, showtime: ShowtimeItem) => void
  onApplyCatalogFilter: (query: string, studio: StudioFilter) => void
}

export function StickyNavbar({
  route,
  nowPlaying,
  upcoming,
  isLoading,
  catalogQuery,
  catalogStudio,
  onGoHome,
  onGoUpcoming,
  onGoStudios,
  onOpenMovieDetail,
  onPickShowtime,
  onApplyCatalogFilter,
}: StickyNavbarProps) {
  const [scrolled, setScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState(catalogQuery)
  const headerRef = useRef<HTMLElement | null>(null)
  const desktopInputRef = useRef<HTMLInputElement | null>(null)
  const mobileInputRef = useRef<HTMLInputElement | null>(null)

  const reduced = useReducedMotion()
  const { scrollY, scrollYProgress } = useScroll()
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  })

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const nextScrolled = latest > 36
    if (nextScrolled !== scrolled) {
      setScrolled(nextScrolled)
    }
  })

  useEffect(() => {
    setQuery(catalogQuery)
  }, [catalogQuery])

  useEffect(() => {
    setMobileMenuOpen(false)
    setSearchOpen(false)
  }, [route])

  const handleCloseSearch = useCallback(() => {
    setSearchOpen(false)
  }, [])

  useEffect(() => {
    const onGlobalKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setMobileMenuOpen(false)
        setSearchOpen(true)
        window.setTimeout(() => {
          desktopInputRef.current?.focus()
          mobileInputRef.current?.focus()
        }, 20)
      }
    }
    window.addEventListener('keydown', onGlobalKey)
    return () => window.removeEventListener('keydown', onGlobalKey)
  }, [])

  useEffect(() => {
    if (!searchOpen) return
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        headerRef.current &&
        !headerRef.current.contains(event.target as Node)
      ) {
        setSearchOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [searchOpen])

  // Over full-bleed dark cinematic backdrops (Home & Film Detail) at top, float cleanly transparent.
  // Once scrolled (or on solid obsidian pages), smoothly morph to obsidian bar with gold hairline.
  const isTransparentTop =
    (route.name === 'home' || route.name === 'movie_detail') && !scrolled

  const activeNavKey =
    route.name === 'upcoming'
      ? 'segera-hadir'
      : route.name === 'studios'
        ? 'studio'
        : route.name === 'home'
          ? 'sedang-tayang'
          : null

  return (
    <motion.header
      ref={headerRef}
      initial={false}
      animate={{
        backgroundColor: isTransparentTop
          ? 'rgba(12, 10, 8, 0.22)'
          : 'rgba(18, 16, 12, 0.96)',
        borderBottomColor: isTransparentTop
          ? 'rgba(255, 194, 74, 0)'
          : 'rgba(255, 194, 74, 0.34)',
      }}
      transition={{ duration: reduced ? 0.08 : 0.22, ease: EASE_OUT_EXPO }}
      className="fixed inset-x-0 top-0 z-40 border-b text-[#f4efe4]"
    >
      <div className="relative mx-auto flex h-[68px] max-w-[1380px] items-center justify-between gap-4 px-5 md:h-[76px] md:px-10">
        {/* Brand Wordmark: nontonin_logo.jpg */}
        <button
          type="button"
          onClick={() => onGoHome()}
          aria-label="Kembali ke beranda Nontonin"
          className="inline-flex shrink-0 items-center px-0.5 py-1 transition-opacity duration-200 hover:opacity-90"
        >
          <img
            src={nontoninLogo}
            alt="Nontonin"
            width={111}
            height={40}
            fetchPriority="high"
            className="h-8 w-auto object-contain mix-blend-lighten md:h-9"
          />
        </button>

        {/* Desktop Nav: Sedang Tayang · Segera Hadir · Studio + Inline Search Input */}
        <nav
          aria-label="Navigasi utama"
          className="hidden items-center gap-6 text-[13px] font-bold uppercase tracking-[0.08em] md:flex lg:gap-7"
        >
          {(
            [
              {
                key: 'sedang-tayang',
                label: 'Sedang Tayang',
                onClick: () => onGoHome('sedang-tayang'),
              },
              {
                key: 'segera-hadir',
                label: 'Segera Hadir',
                onClick: onGoUpcoming,
              },
              {
                key: 'studio',
                label: 'Studio',
                onClick: onGoStudios,
              },
            ] as const
          ).map((item) => {
            const isActive = activeNavKey === item.key
            return (
              <button
                key={item.key}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={item.onClick}
                className={`relative py-1.5 transition-colors duration-200 ${
                  isActive
                    ? 'text-[#ffd55a]'
                    : 'link-underline-smooth text-[#e3dcd0] hover:text-[#ffd55a]'
                }`}
              >
                <span>{item.label}</span>
                {isActive && (
                  <motion.span
                    layoutId="sticky-nav-underline"
                    transition={{
                      duration: reduced ? 0.08 : 0.24,
                      ease: EASE_OUT_EXPO,
                    }}
                    className="absolute inset-x-0 -bottom-0.5 h-[2px] bg-[#ffc24a]"
                  />
                )}
              </button>
            )
          })}

          {/* Inline Search Input (single clean clear icon, zero inner focus box) */}
          <div
            className={`flex min-h-10 w-[220px] items-center gap-2 border px-3 transition-colors duration-150 lg:w-[270px] ${
              searchOpen
                ? 'border-[#ffc24a] bg-[#12100c] text-[#f4efe4]'
                : isTransparentTop
                  ? 'border-[#f4efe4]/30 bg-[#12100c]/55 text-[#f4efe4] hover:border-[#ffc24a]/70'
                  : 'border-[#4a3c22] bg-[#1b1812] text-[#f4efe4] hover:border-[#c88a1e]'
            }`}
          >
            <svg
              aria-hidden="true"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              className="shrink-0 text-[#ffc24a]"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <label htmlFor="navbar-search-input" className="sr-only">
              Cari judul film atau genre
            </label>
            <input
              ref={desktopInputRef}
              id="navbar-search-input"
              type="text"
              inputMode="search"
              autoComplete="off"
              spellCheck={false}
              role="combobox"
              aria-expanded={searchOpen}
              aria-controls="navbar-search-dropdown"
              aria-autocomplete="list"
              value={query}
              onClick={() => setSearchOpen(true)}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value)
                setSearchOpen(true)
              }}
              placeholder="Cari judul film..."
              className="search-input-clean min-h-9 w-full bg-transparent text-[13px] font-medium normal-case tracking-normal text-[#f4efe4] placeholder:text-[#b8ae99]"
            />
            {query.trim().length > 0 && (
              <button
                type="button"
                aria-label="Hapus kata kunci"
                onClick={() => {
                  setQuery('')
                  desktopInputRef.current?.focus()
                }}
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center text-sm font-bold leading-none opacity-80 hover:opacity-100"
              >
                ×
              </button>
            )}
          </div>
        </nav>

        {/* Mobile Actions: Inline Search Bar Toggle + Menu */}
        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            aria-label="Cari dan filter film"
            aria-expanded={searchOpen}
            aria-controls="navbar-search-dropdown"
            onClick={() => {
              setMobileMenuOpen(false)
              setSearchOpen((prev) => {
                const next = !prev
                if (next) {
                  window.setTimeout(() => mobileInputRef.current?.focus(), 30)
                }
                return next
              })
            }}
            className={`inline-flex min-h-11 min-w-11 items-center justify-center border transition-colors ${
              searchOpen
                ? 'border-[#ffc24a] bg-[#12100c] text-[#ffd55a]'
                : 'border-[#4a3c22] bg-[#12100c]/75 text-[#f4efe4]'
            }`}
          >
            <svg
              aria-hidden="true"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
          </button>

          <button
            type="button"
            aria-label={
              mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'
            }
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            onClick={() => {
              setSearchOpen(false)
              setMobileMenuOpen((prev) => !prev)
            }}
            className={`inline-flex min-h-11 min-w-11 items-center justify-center border transition-colors ${
              mobileMenuOpen
                ? 'border-[#ffc24a] bg-[#12100c] text-[#ffd55a]'
                : 'border-[#4a3c22] bg-[#12100c]/75 text-[#f4efe4] hover:border-[#ffc24a]'
            }`}
          >
            <span
              aria-hidden="true"
              className="relative block h-4 w-[18px]"
            >
              <motion.span
                initial={false}
                animate={
                  mobileMenuOpen
                    ? { y: 7, rotate: 45 }
                    : { y: 0, rotate: 0 }
                }
                transition={{
                  duration: reduced ? 0.01 : 0.24,
                  ease: EASE_OUT_EXPO,
                }}
                className="absolute left-0 top-0 block h-[2px] w-full origin-center bg-current will-change-transform"
              />
              <motion.span
                initial={false}
                animate={
                  mobileMenuOpen
                    ? { opacity: 0, scaleX: 0 }
                    : { opacity: 1, scaleX: 1 }
                }
                transition={{
                  duration: reduced ? 0.01 : 0.18,
                  ease: EASE_OUT_EXPO,
                }}
                className="absolute left-0 top-[7px] block h-[2px] w-full origin-center bg-current will-change-transform"
              />
              <motion.span
                initial={false}
                animate={
                  mobileMenuOpen
                    ? { y: -7, rotate: -45 }
                    : { y: 0, rotate: 0 }
                }
                transition={{
                  duration: reduced ? 0.01 : 0.24,
                  ease: EASE_OUT_EXPO,
                }}
                className="absolute left-0 top-[14px] block h-[2px] w-full origin-center bg-current will-change-transform"
              />
            </span>
          </button>
        </div>
      </div>

      {/* Mobile Inline Search Row (only when mobile search icon is active) */}
      {searchOpen && (
        <div className="border-t border-[#332b1c] bg-[#12100c] px-5 py-2.5 md:hidden">
          <div className="flex min-h-10 items-center gap-2 border border-[#4a3c22] bg-[#1b1812] px-3 focus-within:border-[#ffc24a]">
            <svg
              aria-hidden="true"
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#ffc24a"
              strokeWidth="2.2"
              className="shrink-0"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <label htmlFor="navbar-mobile-search-input" className="sr-only">
              Cari judul film atau genre
            </label>
            <input
              ref={mobileInputRef}
              id="navbar-mobile-search-input"
              type="text"
              inputMode="search"
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari judul film..."
              className="search-input-clean min-h-9 w-full bg-transparent text-sm text-[#f4efe4] placeholder:text-[#9c917d]"
            />
            {query.trim().length > 0 && (
              <button
                type="button"
                aria-label="Hapus kata kunci"
                onClick={() => {
                  setQuery('')
                  mobileInputRef.current?.focus()
                }}
                className="shrink-0 px-1 text-sm font-bold text-[#c2b8a3] hover:text-[#ffc24a]"
              >
                ×
              </button>
            )}
          </div>
        </div>
      )}

      {/* Filter & Live Results Dropdown anchored cleanly below header / mobile search */}
      <div className="relative mx-auto max-w-[1380px]">
        <NavbarSearchDropdown
          isOpen={searchOpen}
          query={query}
          onQueryChange={setQuery}
          onClose={handleCloseSearch}
          nowPlaying={nowPlaying}
          upcoming={upcoming}
          isLoading={isLoading}
          initialStudio={catalogStudio}
          onOpenMovieDetail={onOpenMovieDetail}
          onPickShowtime={onPickShowtime}
          onApplyCatalogFilter={onApplyCatalogFilter}
        />
      </div>

      {/* Scroll-progress golden hairline along the bottom of the scrolled navbar */}
      {scrolled && (
        <motion.div
          aria-hidden="true"
          style={{ scaleX: reduced ? scrollYProgress : smoothProgress }}
          className="h-[2px] w-full origin-left bg-[#ffc24a]"
        />
      )}

      {/* Mobile navigation drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.nav
            id="mobile-nav-drawer"
            aria-label="Navigasi ponsel"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={
              reduced
                ? { opacity: 0, transition: { duration: 0.08 } }
                : {
                    opacity: 0,
                    y: -6,
                    transition: { duration: 0.14, ease: EASE_EXIT },
                  }
            }
            transition={{ duration: reduced ? 0.08 : 0.22, ease: EASE_OUT_EXPO }}
            className="mx-5 mb-4 border border-[#3b311f] bg-[#12100c] p-4 text-[#f4efe4] md:hidden"
          >
            <div className="flex flex-col gap-1.5 text-sm font-semibold uppercase tracking-[0.06em]">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false)
                  onGoHome('sedang-tayang')
                }}
                className="group flex min-h-11 items-center justify-between border-b border-[#2b2416] py-2 text-left text-[#f4efe4] transition-colors hover:text-[#ffd55a]"
              >
                <span className="link-underline-smooth">Sedang Tayang</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false)
                  onGoUpcoming()
                }}
                className="group flex min-h-11 items-center justify-between border-b border-[#2b2416] py-2 text-left text-[#f4efe4] transition-colors hover:text-[#ffd55a]"
              >
                <span className="link-underline-smooth">Segera Hadir</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false)
                  onGoStudios()
                }}
                className="group flex min-h-11 items-center justify-between border-b border-[#2b2416] py-2 text-left text-[#f4efe4] transition-colors hover:text-[#ffd55a]"
              >
                <span className="link-underline-smooth">
                  Studio (Lokasi Bioskop)
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false)
                  setSearchOpen(true)
                  window.setTimeout(() => mobileInputRef.current?.focus(), 30)
                }}
                className="mt-2 flex min-h-11 items-center justify-center bg-[#ffc24a] px-4 py-2 text-xs font-bold uppercase tracking-[0.08em] text-[#0b0b0b]"
              >
                Cari &amp; Filter Film
              </button>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </motion.header>
  )
}
