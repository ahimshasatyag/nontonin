import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
} from 'motion/react'
import nontoninCrest from '@/assets/nontonin.png'
import nontoninLogo from '@/assets/nontonin_logo.jpg'
import { EASE_EXIT, EASE_OUT_EXPO } from '@/components/motion/Reveal'
import { NavbarSearchDropdown } from '@/features/movies/components/NavbarSearchDropdown'
import type { StudioFilter } from '@/features/movies/store/useCatalogStore'
import type { AuthUser } from '@/stores/useAuthStore'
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
  authUser: AuthUser | null
  isLoginOpen: boolean
  onOpenLogin: () => void
  onGoHome: (section?: 'sedang-tayang') => void
  onGoUpcoming: () => void
  onGoStudios: () => void
  onOpenMovieDetail: (movie: TmdbMovieSummary) => void
  onPickShowtime: (movie: TmdbMovieSummary, showtime: ShowtimeItem) => void
  onApplyCatalogFilter: (query: string, studio: StudioFilter) => void
}

function SearchGlyph({ size = 16 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  )
}

function AccountGlyph({ size = 16 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </svg>
  )
}

export function StickyNavbar({
  route,
  nowPlaying,
  upcoming,
  isLoading,
  catalogQuery,
  catalogStudio,
  authUser,
  isLoginOpen,
  onOpenLogin,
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
  const searchBtnRef = useRef<HTMLButtonElement | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)

  const reduced = useReducedMotion()
  const { scrollY, scrollYProgress } = useScroll()
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  })

  useMotionValueEvent(scrollY, 'change', (latest) => {
    setScrolled((prev) => {
      if (!prev && latest > 48) return true
      if (prev && latest < 20) return false
      return prev
    })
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
    searchBtnRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!searchOpen) return
    const focusTimer = window.setTimeout(() => {
      searchInputRef.current?.focus()
    }, 60)
    return () => window.clearTimeout(focusTimer)
  }, [searchOpen])

  useEffect(() => {
    const onGlobalKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setMobileMenuOpen(false)
        setSearchOpen(true)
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

  useEffect(() => {
    if (!mobileMenuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setMobileMenuOpen(false)
      }
    }
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        headerRef.current &&
        !headerRef.current.contains(event.target as Node)
      ) {
        setMobileMenuOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', handleOutsideClick)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', handleOutsideClick)
    }
  }, [mobileMenuOpen])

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

  const hasActiveFilter =
    query.trim().length > 0 || catalogStudio !== 'ALL'

  const userInitial = authUser
    ? (authUser.displayName || authUser.email).trim().charAt(0).toUpperCase() ||
      'N'
    : null

  const accountAriaLabel = authUser
    ? `Akun ${authUser.displayName} (${authUser.email})`
    : 'Masuk ke akun Nontonin'

  const handleOpenAccount = () => {
    setSearchOpen(false)
    setMobileMenuOpen(false)
    onOpenLogin()
  }

  const iconButtonRestClass = scrolled
    ? 'border-[#fff6c4]/20 bg-[#0b0907]/45 text-[#f4efe4] hover:border-[#ffc24a]/80 hover:bg-[#1b1812]/80 hover:text-[#ffd55a]'
    : isTransparentTop
      ? 'border-[#fff6c4]/24 bg-[#12100c]/52 text-[#f7f3ea] hover:border-[#ffc24a]/85 hover:bg-[#1b1812]/80 hover:text-[#ffd55a]'
      : 'border-[#4a3c22] bg-[#1b1812]/85 text-[#f4efe4] hover:border-[#ffc24a] hover:text-[#ffd55a]'

  const iconRadiusClass = scrolled ? 'rounded-xl' : 'rounded-none'

  return (
    <header
      ref={headerRef}
      className="pointer-events-none fixed inset-x-0 top-0 z-40 text-[#f4efe4]"
    >
      {/* Key out pure-black background from nontonin_logo.jpg so it floats cleanly on translucent smoked glass */}
      <svg
        aria-hidden="true"
        width="0"
        height="0"
        className="pointer-events-none absolute h-0 w-0 overflow-hidden"
      >
        <defs>
          <filter
            id="nontonin-wordmark-key"
            colorInterpolationFilters="sRGB"
          >
            <feColorMatrix
              type="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  1.6 1.6 1.2 0 -0.18"
            />
          </filter>
        </defs>
      </svg>

      {/* Seamless feathered smoked-glass top veil (no hard bottom border cutting across movie artwork) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-x-0 top-0 transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          scrolled
            ? 'h-[68px] opacity-0 md:h-[76px]'
            : isTransparentTop
              ? 'h-[88px] opacity-100 backdrop-blur-md backdrop-saturate-[1.35] md:h-[96px]'
              : 'h-[68px] border-b border-[#fff6c4]/14 bg-[#12100c]/86 opacity-100 backdrop-blur-md backdrop-saturate-125 md:h-[76px]'
        }`}
        style={
          !scrolled && isTransparentTop
            ? {
                background:
                  'linear-gradient(180deg, rgba(14, 12, 9, 0.74) 0%, rgba(14, 12, 9, 0.48) 58%, rgba(14, 12, 9, 0) 100%)',
                maskImage:
                  'linear-gradient(180deg, black 62%, transparent 100%)',
                WebkitMaskImage:
                  'linear-gradient(180deg, black 62%, transparent 100%)',
              }
            : undefined
        }
      />

      <div
        className={`relative mx-auto w-full transition-[padding] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          scrolled ? 'px-3 pt-3 md:px-6 md:pt-3.5' : 'px-0 pt-0'
        }`}
      >
        {/* Morphing Navbar Container: full-width top bar <-> compact centered liquid glass dock */}
        <div
          className={`pointer-events-auto relative mx-auto w-full transition-[max-width,border-radius,background-color,border-color,box-shadow] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            scrolled
              ? 'max-w-full rounded-[20px] border border-[#fff6c4]/24 bg-[#15120c]/68 backdrop-blur-2xl backdrop-saturate-150 shadow-[0_20px_54px_rgba(0,0,0,0.62),0_0_0_1px_rgba(255,194,74,0.12),inset_0_1.5px_0_rgba(255,246,196,0.34),inset_0_-1px_0_rgba(255,194,74,0.14)] md:max-w-[720px]'
              : 'max-w-[1380px] rounded-none border border-transparent bg-transparent shadow-none'
          }`}
        >
          {/* Liquid glass top specular sheen & clipped scroll-progress hairline */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[20px] transition-opacity duration-300 ${
              scrolled ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 68% 52% at 50% 0%, rgba(255, 224, 130, 0.16) 0%, rgba(255, 194, 74, 0.04) 48%, rgba(255, 194, 74, 0) 78%), linear-gradient(155deg, rgba(255, 246, 196, 0.12) 0%, rgba(255, 246, 196, 0.02) 34%, rgba(0, 0, 0, 0.14) 100%)',
              }}
            />
            {scrolled && (
              <motion.div
                style={{ scaleX: reduced ? scrollYProgress : smoothProgress }}
                className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-[#ffc24a]"
              />
            )}
          </div>

          <div
            className={`relative flex items-center justify-between gap-3 transition-[height,padding] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none md:grid md:grid-cols-[1fr_auto_1fr] md:items-center md:gap-4 ${
              scrolled
                ? 'h-[58px] px-3 md:h-[62px] md:px-4'
                : 'h-[68px] px-5 md:h-[76px] md:px-10'
            }`}
          >
            {/* Left: Brand Logo morphing right into nontonin.png crest when scrolled */}
            <motion.div
              initial={false}
              animate={
                reduced
                  ? { x: 0 }
                  : scrolled
                    ? { x: [-14, 0] }
                    : { x: [12, 0] }
              }
              transition={{
                duration: reduced ? 0.06 : 0.42,
                ease: EASE_OUT_EXPO,
              }}
              className={`flex items-center justify-self-start transition-opacity duration-200 ${
                searchOpen
                  ? 'pointer-events-none opacity-0 md:pointer-events-auto md:opacity-100'
                  : 'opacity-100'
              }`}
            >
              <button
                type="button"
                onClick={() => onGoHome()}
                aria-label="Kembali ke beranda Nontonin"
                className={`inline-flex min-h-11 shrink-0 items-center overflow-hidden px-0.5 py-1 transition-opacity duration-200 hover:opacity-90 ${
                  scrolled ? 'min-w-11 justify-center rounded-xl' : ''
                }`}
              >
                <AnimatePresence mode="wait" initial={false}>
                  {scrolled ? (
                    <motion.span
                      key="logo-crest"
                      initial={
                        reduced
                          ? { opacity: 0 }
                          : { opacity: 0, x: -18, scale: 0.84 }
                      }
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={
                        reduced
                          ? { opacity: 0, transition: { duration: 0.06 } }
                          : {
                              opacity: 0,
                              x: -14,
                              scale: 0.88,
                              transition: { duration: 0.16, ease: EASE_EXIT },
                            }
                      }
                      transition={{
                        duration: reduced ? 0.08 : 0.34,
                        ease: EASE_OUT_EXPO,
                      }}
                      className="flex h-10 w-10 items-center justify-center overflow-hidden"
                    >
                      <img
                        src={nontoninCrest}
                        alt="Nontonin"
                        width={76}
                        height={76}
                        className="h-[76px] w-[76px] max-w-none shrink-0 object-contain drop-shadow-[0_4px_12px_rgba(255,194,74,0.28)]"
                      />
                    </motion.span>
                  ) : (
                    <motion.span
                      key="logo-wordmark"
                      initial={
                        reduced
                          ? { opacity: 0 }
                          : { opacity: 0, x: 14, scale: 0.94 }
                      }
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={
                        reduced
                          ? { opacity: 0, transition: { duration: 0.06 } }
                          : {
                              opacity: 0,
                              x: 16,
                              scale: 0.9,
                              transition: { duration: 0.16, ease: EASE_EXIT },
                            }
                      }
                      transition={{
                        duration: reduced ? 0.08 : 0.32,
                        ease: EASE_OUT_EXPO,
                      }}
                      className="inline-flex items-center"
                    >
                      <img
                        src={nontoninLogo}
                        alt="Nontonin"
                        width={111}
                        height={40}
                        fetchPriority="high"
                        style={{ filter: 'url(#nontonin-wordmark-key)' }}
                        className="h-8 w-auto object-contain md:h-9"
                      />
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            </motion.div>

            {/* Center: Primary Navigation Links (Sedang Tayang, Segera Hadir, Studio) */}
            <nav
              aria-label="Navigasi utama"
              className={`hidden items-center justify-self-center font-bold uppercase tracking-[0.08em] transition-[gap,opacity] duration-200 md:flex ${
                scrolled
                  ? 'gap-5 text-[12px] lg:gap-6 lg:text-[13px]'
                  : 'gap-7 text-[13px] lg:gap-9'
              } ${
                scrolled && searchOpen
                  ? 'pointer-events-none opacity-0'
                  : 'opacity-100'
              }`}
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
                    className={`relative min-h-11 py-1.5 transition-colors duration-200 ${
                      !scrolled && isTransparentTop
                        ? 'drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]'
                        : ''
                    } ${
                      isActive
                        ? 'text-[#ffd55a]'
                        : 'link-underline-smooth text-[#f7f3ea] hover:text-[#ffd55a]'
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
                        className="absolute inset-x-0 bottom-1.5 h-[2px] bg-[#ffc24a]"
                      />
                    )}
                  </button>
                )
              })}
            </nav>

            {/* Right: Search & Account Icons gliding left when scrolled */}
            <motion.div
              initial={false}
              animate={
                reduced
                  ? { x: 0 }
                  : scrolled
                    ? { x: [14, 0] }
                    : { x: [-12, 0] }
              }
              transition={{
                duration: reduced ? 0.06 : 0.42,
                ease: EASE_OUT_EXPO,
              }}
              className="flex items-center justify-self-end gap-2 md:gap-2"
            >
              {/* Fixed 44x44 anchor keeps centered nav locked while search box expands smoothly leftward */}
              <div className="relative h-11 w-11 shrink-0">
                <div
                  className={`absolute right-0 top-0 z-20 flex h-11 items-center overflow-hidden border transition-[width,background-color,border-color,color,border-radius] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${iconRadiusClass} ${
                    searchOpen
                      ? scrolled
                        ? 'w-[calc(100vw-152px)] border-[#ffc24a] bg-[#0e0c09]/92 text-[#f4efe4] md:w-[576px]'
                        : 'w-[calc(100vw-144px)] border-[#ffc24a] bg-[#12100c] text-[#f4efe4] md:w-[210px] lg:w-[250px] xl:w-[300px]'
                      : hasActiveFilter
                        ? 'w-11 border-[#ffc24a] bg-[#12100c]/85 text-[#ffd55a]'
                        : `w-11 ${iconButtonRestClass}`
                  }`}
                >
                  <button
                    ref={searchBtnRef}
                    type="button"
                    aria-label={
                      searchOpen
                        ? 'Tutup pencarian dan filter film'
                        : 'Cari dan filter film'
                    }
                    aria-expanded={searchOpen}
                    aria-controls="navbar-search-dropdown"
                    title="Cari dan filter film (Ctrl+K)"
                    onClick={() => {
                      setMobileMenuOpen(false)
                      setSearchOpen((prev) => !prev)
                    }}
                    className={`inline-flex h-11 w-11 shrink-0 items-center justify-center transition-colors duration-150 focus-visible:outline-offset-[-3px] ${
                      searchOpen
                        ? 'text-[#ffc24a] hover:text-[#ffd55a]'
                        : 'text-current'
                    }`}
                  >
                    <SearchGlyph size={17} />
                  </button>

                  {searchOpen && (
                    <>
                      <label htmlFor="navbar-search-input" className="sr-only">
                        Cari judul film atau genre
                      </label>
                      <input
                        ref={searchInputRef}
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
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Cari judul film..."
                        className="search-input-clean h-full min-w-0 flex-1 bg-transparent pr-2 text-[13px] font-medium text-[#f4efe4] placeholder:text-[#b8ae99]"
                      />
                      {query.trim().length > 0 && (
                        <button
                          type="button"
                          aria-label="Hapus kata kunci"
                          onClick={() => {
                            setQuery('')
                            searchInputRef.current?.focus()
                          }}
                          className="inline-flex h-11 w-9 shrink-0 items-center justify-center text-sm font-bold leading-none text-[#c2b8a3] transition-colors hover:text-[#ffd55a] focus-visible:outline-offset-[-3px]"
                        >
                          ×
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              <button
                type="button"
                aria-label={accountAriaLabel}
                aria-haspopup="dialog"
                aria-expanded={isLoginOpen}
                title={authUser ? authUser.email : 'Masuk Akun'}
                onClick={handleOpenAccount}
                className={`inline-flex min-h-11 min-w-11 items-center justify-center border transition-[background-color,border-color,color,border-radius] duration-300 active:bg-[#241e14] ${iconRadiusClass} ${
                  isLoginOpen || authUser
                    ? 'border-[#ffc24a] bg-[#12100c]/85 text-[#ffd55a]'
                    : iconButtonRestClass
                }`}
              >
                {userInitial ? (
                  <span
                    aria-hidden="true"
                    className="font-display text-lg font-extrabold uppercase leading-none"
                  >
                    {userInitial}
                  </span>
                ) : (
                  <AccountGlyph size={17} />
                )}
              </button>

              <button
                type="button"
                aria-label={
                  mobileMenuOpen
                    ? 'Tutup menu navigasi'
                    : 'Buka menu navigasi'
                }
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-nav-drawer"
                onClick={() => {
                  setSearchOpen(false)
                  setMobileMenuOpen((prev) => !prev)
                }}
                className={`inline-flex min-h-11 min-w-11 items-center justify-center border transition-[background-color,border-color,color,border-radius] duration-300 md:hidden ${iconRadiusClass} ${
                  mobileMenuOpen
                    ? 'border-[#ffc24a] bg-[#12100c]/85 text-[#ffd55a]'
                    : iconButtonRestClass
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
            </motion.div>
          </div>

          {/* Search & Filter Dropdown anchored cleanly beneath the active navbar container */}
          <NavbarSearchDropdown
            isOpen={searchOpen}
            scrolled={scrolled}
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

        {/* Mobile navigation drawer (liquid glass + centered links) */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.nav
              id="mobile-nav-drawer"
              aria-label="Navigasi ponsel"
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                reduced
                  ? { opacity: 0, transition: { duration: 0.08 } }
                  : {
                      opacity: 0,
                      y: -6,
                      scale: 0.98,
                      transition: { duration: 0.14, ease: EASE_EXIT },
                    }
              }
              transition={{ duration: reduced ? 0.08 : 0.24, ease: EASE_OUT_EXPO }}
              className={`pointer-events-auto relative mx-auto mb-4 overflow-hidden rounded-[20px] border border-[#fff6c4]/24 bg-[#15120c]/68 p-4 text-[#f4efe4] backdrop-blur-2xl backdrop-saturate-150 shadow-[0_24px_60px_rgba(0,0,0,0.64),0_0_0_1px_rgba(255,194,74,0.12),inset_0_1.5px_0_rgba(255,246,196,0.34),inset_0_-1px_0_rgba(255,194,74,0.14)] md:hidden ${
                scrolled ? 'mt-2.5' : 'mx-4 mt-2.5'
              }`}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[20px]"
                style={{
                  background:
                    'radial-gradient(ellipse 72% 40% at 50% 0%, rgba(255, 224, 130, 0.16) 0%, rgba(255, 194, 74, 0.04) 48%, rgba(255, 194, 74, 0) 78%), linear-gradient(155deg, rgba(255, 246, 196, 0.12) 0%, rgba(255, 246, 196, 0.02) 34%, rgba(0, 0, 0, 0.16) 100%)',
                }}
              />

              <div className="relative z-10 flex flex-col gap-1 text-sm font-bold uppercase tracking-[0.08em]">
                {(
                  [
                    {
                      key: 'sedang-tayang',
                      label: 'Sedang Tayang',
                      onClick: () => {
                        setMobileMenuOpen(false)
                        onGoHome('sedang-tayang')
                      },
                    },
                    {
                      key: 'segera-hadir',
                      label: 'Segera Hadir',
                      onClick: () => {
                        setMobileMenuOpen(false)
                        onGoUpcoming()
                      },
                    },
                    {
                      key: 'studio',
                      label: 'Studio (Lokasi Bioskop)',
                      onClick: () => {
                        setMobileMenuOpen(false)
                        onGoStudios()
                      },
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
                      className={`group flex min-h-11 w-full items-center justify-center border-b border-[#fff6c4]/12 py-2.5 text-center transition-colors ${
                        isActive
                          ? 'text-[#ffd55a]'
                          : 'text-[#f4efe4] hover:text-[#ffd55a]'
                      }`}
                    >
                      <span
                        className={
                          isActive
                            ? 'relative pb-1 after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-[#ffc24a]'
                            : 'link-underline-smooth pb-1'
                        }
                      >
                        {item.label}
                      </span>
                    </button>
                  )
                })}

                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false)
                      setSearchOpen(true)
                    }}
                    className="flex min-h-11 items-center justify-center rounded-xl border border-[#fff6c4]/20 bg-[#0b0907]/50 px-3 py-2 text-xs font-bold uppercase tracking-[0.08em] text-[#f4efe4] shadow-[inset_0_1px_0_rgba(255,246,196,0.1)] transition-colors hover:border-[#ffc24a]/80 hover:text-[#ffd55a]"
                  >
                    Cari Film
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenAccount}
                    className="flex min-h-11 items-center justify-center rounded-xl bg-[#ffc24a] px-3 py-2 text-xs font-bold uppercase tracking-[0.08em] text-[#0b0b0b] shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] transition-colors hover:bg-[#ffd55a] active:bg-[#e5a32b]"
                  >
                    {authUser ? 'Kelola Akun' : 'Masuk Akun'}
                  </button>
                </div>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </div>
    </header>
  )
}
