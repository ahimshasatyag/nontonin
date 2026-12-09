import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Reveal, RevealItem } from '@/components/motion/Reveal'
import {
  buildShowtimesForMovie,
  CINEMA_VENUES,
  formatRupiah,
} from '@/features/booking/data/localSeed'
import { getMovieDetail, getTmdbImageUrl } from '@/lib/tmdb'
import type { StudioFilter } from '@/features/movies/store/useCatalogStore'
import type { ShowtimeItem } from '@/types/cinema'
import type {
  TmdbCastMember,
  TmdbMovieDetail,
  TmdbMovieSummary,
} from '@/types/tmdb'

interface MovieDetailPageProps {
  movieId: number
  initialMovie?: TmdbMovieSummary
  onBack: () => void
  onPickShowtime: (movie: TmdbMovieSummary, showtime: ShowtimeItem) => void
  onGoStudios: () => void
}

const CINEMA_EASE = [0.22, 1, 0.36, 1] as const
const CINEMA_EXIT = [0.4, 0, 0.2, 1] as const

const STUDIO_FILTERS: { value: StudioFilter; label: string }[] = [
  { value: 'ALL', label: 'Semua Studio' },
  { value: 'IMAX', label: 'IMAX' },
  { value: 'DOLBY', label: 'Dolby Atmos' },
  { value: 'PREMIERE', label: 'Premiere' },
  { value: 'REGULAR', label: 'Regular' },
]

const LANGUAGE_LABELS: Record<string, string> = {
  en: 'Inggris',
  id: 'Indonesia',
  ja: 'Jepang',
  ko: 'Korea',
  hi: 'Hindi',
  zh: 'Mandarin',
  fr: 'Prancis',
  es: 'Spanyol',
  th: 'Thailand',
}

function formatLanguage(code?: string): string {
  if (!code) return 'Tidak tercatat'
  return LANGUAGE_LABELS[code.toLowerCase()] ?? code.toUpperCase()
}

function StarRatingInline({ voteAverage }: { voteAverage: number }) {
  const fullStars = Math.round(Math.max(0, Math.min(5, voteAverage / 2)))
  return (
    <span className="inline-flex items-center gap-1">
      {Array.from({ length: 5 }).map((_, i) => (
        <svg
          key={i}
          aria-hidden="true"
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill={i < fullStars ? '#ffc24a' : 'none'}
          stroke="#ffc24a"
          strokeWidth="1.8"
          className={i < fullStars ? 'opacity-100' : 'opacity-40'}
        >
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      ))}
      <span className="tabular ml-1 font-bold text-[#f4efe4]">
        {voteAverage.toFixed(1)} / 10
      </span>
    </span>
  )
}

export function MovieDetailPage({
  movieId,
  initialMovie,
  onBack,
  onPickShowtime,
  onGoStudios,
}: MovieDetailPageProps) {
  const [detail, setDetail] = useState<TmdbMovieDetail | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [selectedCity, setSelectedCity] = useState<string>('Jakarta')
  const [selectedVenueId, setSelectedVenueId] = useState<string>('ALL')
  const [studioFilter, setStudioFilter] = useState<StudioFilter>('ALL')
  const [castPage, setCastPage] = useState(0)
  const [trailerOpen, setTrailerOpen] = useState(false)
  const [isLeaving, setIsLeaving] = useState(false)
  const leaveTimerRef = useRef<number | null>(null)
  const reduced = useReducedMotion()

  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setErrorMessage(null)
    setCastPage(0)
    setTrailerOpen(false)
    setIsLeaving(false)

    getMovieDetail(movieId, controller.signal)
      .then((data) => {
        setDetail(data)
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Gagal memuat detail film dari TMDB.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      })

    return () => {
      controller.abort()
      if (leaveTimerRef.current !== null) {
        window.clearTimeout(leaveTimerRef.current)
      }
    }
  }, [movieId])

  useEffect(() => {
    if (!trailerOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setTrailerOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [trailerOpen])

  const handleBackSmooth = () => {
    if (isLeaving) return
    if (reduced) {
      onBack()
      return
    }
    setIsLeaving(true)
    leaveTimerRef.current = window.setTimeout(() => {
      onBack()
    }, 240)
  }

  const movieSummary: TmdbMovieSummary | null = useMemo(() => {
    if (detail) {
      return {
        id: detail.id,
        title: detail.title,
        original_title: detail.original_title,
        overview: detail.overview,
        poster_path: detail.poster_path,
        backdrop_path: detail.backdrop_path,
        release_date: detail.release_date,
        vote_average: detail.vote_average,
        vote_count: detail.vote_count,
        genre_ids: detail.genres.map((g) => g.id),
        popularity: detail.popularity,
        adult: detail.adult,
        original_language: detail.original_language,
      }
    }
    return initialMovie ?? null
  }, [detail, initialMovie])

  const allShowtimes = useMemo(
    () => buildShowtimesForMovie(movieId),
    [movieId],
  )

  const availableFormats = useMemo(
    () => Array.from(new Set(allShowtimes.map((s) => s.studioType))),
    [allShowtimes],
  )

  const cities = useMemo(
    () => Array.from(new Set(CINEMA_VENUES.map((v) => v.city))),
    [],
  )

  const venuesInSelectedCity = useMemo(
    () =>
      CINEMA_VENUES.filter(
        (venue) => selectedCity === 'ALL' || venue.city === selectedCity,
      ),
    [selectedCity],
  )

  const groupedVenues = useMemo(() => {
    return venuesInSelectedCity
      .filter(
        (venue) => selectedVenueId === 'ALL' || venue.id === selectedVenueId,
      )
      .map((venue) => {
        const slots = allShowtimes.filter(
          (slot) =>
            slot.venueId === venue.id &&
            (studioFilter === 'ALL' || slot.studioType === studioFilter),
        )
        return { venue, slots }
      })
      .filter((entry) => entry.slots.length > 0)
  }, [venuesInSelectedCity, selectedVenueId, allShowtimes, studioFilter])

  const backdropUrl = getTmdbImageUrl(
    detail?.backdrop_path ??
      initialMovie?.backdrop_path ??
      detail?.poster_path ??
      initialMovie?.poster_path,
    'w1280',
  )

  const trailer = detail?.videos?.results?.find(
    (v) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser'),
  )

  const directors = useMemo(() => {
    const crew = detail?.credits?.crew ?? []
    const names = crew
      .filter((member) => member.job === 'Director')
      .map((member) => member.name)
    return names.length > 0 ? names.slice(0, 2).join(', ') : null
  }, [detail])

  const countries = useMemo(() => {
    const list = detail?.production_countries ?? []
    if (list.length === 0) return null
    return list
      .slice(0, 2)
      .map((c) => c.name)
      .join(', ')
  }, [detail])

  const castPages = useMemo<TmdbCastMember[][]>(() => {
    const list = (detail?.credits?.cast ?? []).slice(0, 9)
    const pages: TmdbCastMember[][] = []
    for (let i = 0; i < list.length; i += 3) {
      pages.push(list.slice(i, i + 3))
    }
    return pages
  }, [detail])

  const maxCastPage = Math.max(0, castPages.length - 1)
  const safeCastPage = Math.min(castPage, maxCastPage)

  const handlePlayTrailer = () => {
    if (trailer) {
      setTrailerOpen(true)
      return
    }
    if (movieSummary) {
      const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${movieSummary.title} official trailer`)}`
      window.open(searchUrl, '_blank', 'noopener,noreferrer')
    }
  }

  const specRows = [
    {
      label: 'Rating',
      content:
        movieSummary && movieSummary.vote_average > 0 ? (
          <StarRatingInline voteAverage={movieSummary.vote_average} />
        ) : (
          <span className="text-[#d7cfbf]">Belum ada skor</span>
        ),
    },
    {
      label: 'Format',
      content: (
        <span className="font-semibold text-[#f4efe4]">
          {availableFormats.join(', ')}
        </span>
      ),
    },
    {
      label: 'Genre',
      content: (
        <span className="text-[#f4efe4]">
          {detail?.genres?.length
            ? detail.genres.map((g) => g.name).join(', ')
            : isLoading
              ? 'Memuat...'
              : 'Tidak tercatat'}
        </span>
      ),
    },
    {
      label: 'Negara',
      content: (
        <span className="text-[#f4efe4]">
          {countries ?? (isLoading ? 'Memuat...' : 'Internasional')}
        </span>
      ),
    },
    {
      label: 'Durasi',
      content: (
        <span className="tabular text-[#f4efe4]">
          {detail?.runtime
            ? `${detail.runtime} menit`
            : isLoading
              ? 'Memuat...'
              : 'Menyusul'}
        </span>
      ),
    },
    {
      label: 'Bahasa',
      content: (
        <span className="text-[#f4efe4]">
          {formatLanguage(
            detail?.original_language ?? movieSummary?.original_language,
          )}
        </span>
      ),
    },
    {
      label: 'Sutradara',
      content: (
        <span className="text-[#f4efe4]">
          {directors ?? (isLoading ? 'Memuat...' : 'Tidak tercatat')}
        </span>
      ),
    },
  ]

  return (
    <div className="min-h-screen bg-[#12100c] text-[#f4efe4]">
      {/* Full-Bleed Cinematic Film Detail Hero Stage (unbroken backdrop + staged reveal matching video) */}
      <section className="relative min-h-[700px] overflow-hidden bg-[#0e0c09] pt-[84px] md:min-h-[760px] md:pt-[96px]">
        {backdropUrl && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <motion.img
              src={backdropUrl}
              alt=""
              width={1280}
              height={720}
              fetchPriority="high"
              initial={
                reduced
                  ? { opacity: 0.78, scale: 1 }
                  : { opacity: 0.8, scale: 1.04 }
              }
              animate={
                isLeaving
                  ? { opacity: 0.74, scale: 1.02 }
                  : { opacity: 0.78, scale: 1 }
              }
              transition={{
                duration: reduced ? 0.1 : isLeaving ? 0.24 : 0.85,
                ease: CINEMA_EASE,
              }}
              className="h-full w-full object-cover object-center will-change-transform"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(90deg, rgba(11,10,8,0.92) 0%, rgba(11,10,8,0.40) 38%, rgba(11,10,8,0.34) 58%, rgba(11,10,8,0.94) 100%)',
              }}
            />
            <div
              className="absolute inset-x-0 top-0 h-32"
              style={{
                background:
                  'linear-gradient(180deg, rgba(11,10,8,0.86) 0%, rgba(11,10,8,0) 100%)',
              }}
            />
            <div
              className="absolute inset-x-0 bottom-0 h-36"
              style={{
                background:
                  'linear-gradient(0deg, #12100c 0%, rgba(18,16,12,0.52) 55%, rgba(18,16,12,0) 100%)',
              }}
            />
          </div>
        )}

        <div className="relative z-10 mx-auto flex min-h-[620px] max-w-[1380px] flex-col justify-between px-5 pb-12 pt-5 md:min-h-[660px] md:px-10 md:pb-14 md:pt-8">
          {/* Top Utility Navigation */}
          <motion.div
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: -8 }}
            animate={isLeaving ? { opacity: 0, y: -8 } : { opacity: 1, y: 0 }}
            transition={{
              duration: reduced ? 0.08 : isLeaving ? 0.18 : 0.4,
              ease: CINEMA_EASE,
            }}
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <button
              type="button"
              onClick={handleBackSmooth}
              className="inline-flex min-h-10 items-center gap-2 border border-[#f4efe4]/30 bg-[#12100c]/70 px-4 py-2 text-xs font-bold uppercase tracking-[0.07em] text-[#f4efe4] transition-colors hover:border-[#ffc24a] hover:text-[#ffd55a]"
            >
              <svg
                aria-hidden="true"
                width="14"
                height="14"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M10 3.5L5.5 8l4.5 4.5" />
              </svg>
              <span>Kembali</span>
            </button>

            <button
              type="button"
              onClick={onGoStudios}
              className="inline-flex min-h-10 items-center border border-[#3b311f] bg-[#12100c]/75 px-4 py-2 text-xs font-semibold uppercase tracking-[0.06em] text-[#e5a32b] transition-colors hover:border-[#ffc24a]"
            >
              Semua Lokasi Bioskop
            </button>
          </motion.div>

          {errorMessage && !movieSummary ? (
            <div
              role="alert"
              className="my-auto max-w-xl border border-[#9a6a12] bg-[#1b1812]/95 p-6"
            >
              <h1 className="font-display text-3xl font-bold uppercase text-[#ffc24a]">
                Gagal Memuat Detail Film
              </h1>
              <p className="mt-2 text-sm text-[#f4efe4]">{errorMessage}</p>
            </div>
          ) : (
            <div className="my-auto grid grid-cols-1 items-center gap-10 py-8 lg:grid-cols-12 lg:gap-6">
              {/* LEFT COLUMN: Stage 1 Title + Stage 2 Staggered Metadata Spec Table */}
              <div className="lg:col-span-4">
                <div className="overflow-hidden">
                  <motion.h1
                    initial={reduced ? { opacity: 1 } : { opacity: 0, y: 28 }}
                    animate={
                      isLeaving
                        ? { opacity: 0, x: -24 }
                        : { opacity: 1, y: 0, x: 0 }
                    }
                    transition={{
                      duration: reduced ? 0.08 : isLeaving ? 0.22 : 0.52,
                      delay: reduced || isLeaving ? 0 : 0.04,
                      ease: isLeaving ? CINEMA_EXIT : CINEMA_EASE,
                    }}
                    className="font-display text-[clamp(2.6rem,4.6vw,4.2rem)] font-extrabold uppercase leading-[0.94] tracking-[-0.02em] text-[#f4efe4]"
                  >
                    {movieSummary?.title ?? 'Memuat Detail Film...'}
                  </motion.h1>
                </div>

                <dl className="mt-6 space-y-3 text-xs sm:text-sm">
                  {specRows.map((row, idx) => (
                    <motion.div
                      key={row.label}
                      initial={
                        reduced ? { opacity: 1 } : { opacity: 0, x: -16 }
                      }
                      animate={
                        isLeaving
                          ? { opacity: 0, x: -20 }
                          : { opacity: 1, x: 0 }
                      }
                      transition={{
                        duration: reduced ? 0.08 : isLeaving ? 0.2 : 0.44,
                        delay:
                          reduced || isLeaving ? 0 : 0.14 + idx * 0.042,
                        ease: isLeaving ? CINEMA_EXIT : CINEMA_EASE,
                      }}
                      className="grid grid-cols-[100px_1fr] items-baseline gap-3"
                    >
                      <dt className="text-[#c2b8a3]">{row.label}</dt>
                      <dd>{row.content}</dd>
                    </motion.div>
                  ))}
                </dl>
              </div>

              {/* CENTER COLUMN: Stage 4 Centered Circular Play Trailer Button */}
              <motion.div
                initial={
                  reduced ? { opacity: 1 } : { opacity: 0, scale: 0.74 }
                }
                animate={
                  isLeaving
                    ? { opacity: 0, scale: 0.82 }
                    : { opacity: 1, scale: 1 }
                }
                transition={{
                  duration: reduced ? 0.08 : isLeaving ? 0.2 : 0.5,
                  delay: reduced || isLeaving ? 0 : 0.3,
                  ease: isLeaving ? CINEMA_EXIT : CINEMA_EASE,
                }}
                className="flex flex-col items-center justify-center py-4 lg:col-span-4 lg:py-0"
              >
                <button
                  type="button"
                  onClick={handlePlayTrailer}
                  aria-label={
                    trailer
                      ? `Putar trailer ${movieSummary?.title ?? 'film'}`
                      : `Cari trailer ${movieSummary?.title ?? 'film'} di YouTube`
                  }
                  className="group relative inline-flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#f4efe4]/75 bg-[#12100c]/45 text-[#f4efe4] transition-all duration-200 hover:scale-105 hover:border-[#ffc24a] hover:bg-[#ffc24a] hover:text-[#0b0b0b] md:h-24 md:w-24"
                >
                  <svg
                    aria-hidden="true"
                    width="30"
                    height="30"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    className="translate-x-0.5"
                  >
                    <polygon points="7 4 20 12 7 20 7 4" />
                  </svg>
                </button>
                <span className="mt-3 text-[11px] font-bold uppercase tracking-[0.1em] text-[#d7cfbf]">
                  {trailer ? 'Putar Trailer Resmi' : 'Cari Trailer di YouTube'}
                </span>
              </motion.div>

              {/* RIGHT COLUMN: Stage 3 Continuous Horizontal Cast Track + Stage 5 Storyline */}
              <div className="flex flex-col gap-6 lg:col-span-4">
                <motion.div
                  initial={reduced ? { opacity: 1 } : { opacity: 0, x: 36 }}
                  animate={
                    isLeaving ? { opacity: 0, x: 36 } : { opacity: 1, x: 0 }
                  }
                  transition={{
                    duration: reduced ? 0.08 : isLeaving ? 0.22 : 0.54,
                    delay: reduced || isLeaving ? 0 : 0.22,
                    ease: isLeaving ? CINEMA_EXIT : CINEMA_EASE,
                  }}
                >
                  <h2 className="text-sm font-bold tracking-[0.04em] text-[#f4efe4]">
                    Pemeran Utama
                  </h2>

                  {isLoading && castPages.length === 0 ? (
                    <div className="mt-3 grid grid-cols-3 gap-3">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <div
                          key={`cast-sk-${i}`}
                          className="aspect-[4/3] border border-[#2c2417] bg-[#1b1812]/80"
                        />
                      ))}
                    </div>
                  ) : castPages.length === 0 ? (
                    <p className="mt-2 text-xs text-[#c2b8a3]">
                      Daftar pemeran belum tersedia dari TMDB.
                    </p>
                  ) : (
                    <>
                      {/* True Continuous Horizontal Sliding Track */}
                      <div className="mt-3 overflow-hidden">
                        <motion.div
                          className="flex will-change-transform"
                          animate={{ x: `-${safeCastPage * 100}%` }}
                          transition={{
                            duration: reduced ? 0.08 : 0.52,
                            ease: CINEMA_EASE,
                          }}
                        >
                          {castPages.map((pageActors, pageIdx) => (
                            <div
                              key={`cast-page-${pageIdx}`}
                              className="grid w-full shrink-0 grid-cols-3 gap-3"
                            >
                              {pageActors.map((actor) => {
                                const photoUrl = getTmdbImageUrl(
                                  actor.profile_path,
                                  'w185',
                                )
                                return (
                                  <div key={actor.id} className="min-w-0">
                                    <div className="aspect-[4/3] w-full overflow-hidden border border-[#f4efe4]/22 bg-[#1b1812]">
                                      {photoUrl ? (
                                        <img
                                          src={photoUrl}
                                          alt={actor.name}
                                          width={185}
                                          height={139}
                                          decoding="async"
                                          className="h-full w-full object-cover object-top"
                                        />
                                      ) : (
                                        <div className="flex h-full w-full items-center justify-center text-xs font-bold text-[#c2b8a3]">
                                          {actor.name.slice(0, 2).toUpperCase()}
                                        </div>
                                      )}
                                    </div>
                                    <div className="mt-1.5 truncate text-xs font-semibold text-[#f4efe4]">
                                      {actor.name}
                                    </div>
                                    {actor.character && (
                                      <div className="truncate text-[10px] text-[#c2b8a3]">
                                        {actor.character}
                                      </div>
                                    )}
                                  </div>
                                )
                              })}
                            </div>
                          ))}
                        </motion.div>
                      </div>

                      {/* Cast Carousel Arrows + Sliding Thumb Progress Bar (exact video behavior) */}
                      <div className="mt-4 flex items-center gap-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setCastPage((prev) =>
                                prev <= 0 ? maxCastPage : prev - 1,
                              )
                            }
                            disabled={maxCastPage === 0}
                            aria-label="Pemeran sebelumnya"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#f4efe4]/30 bg-[#12100c]/70 text-[#f4efe4] transition-colors hover:border-[#ffc24a] hover:bg-[#ffc24a] hover:text-[#0b0b0b] disabled:opacity-35"
                          >
                            <svg
                              aria-hidden="true"
                              width="14"
                              height="14"
                              viewBox="0 0 16 16"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                            >
                              <path d="M10 3.5L5.5 8l4.5 4.5" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setCastPage((prev) =>
                                prev >= maxCastPage ? 0 : prev + 1,
                              )
                            }
                            disabled={maxCastPage === 0}
                            aria-label="Pemeran berikutnya"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#f4efe4]/30 bg-[#12100c]/70 text-[#f4efe4] transition-colors hover:border-[#ffc24a] hover:bg-[#ffc24a] hover:text-[#0b0b0b] disabled:opacity-35"
                          >
                            <svg
                              aria-hidden="true"
                              width="14"
                              height="14"
                              viewBox="0 0 16 16"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                            >
                              <path d="M6 3.5L10.5 8 6 12.5" />
                            </svg>
                          </button>
                        </div>

                        <div
                          aria-hidden="true"
                          className="relative h-[2px] flex-1 overflow-hidden bg-[#f4efe4]/20"
                        >
                          <motion.div
                            className="h-full bg-[#ffc24a]"
                            style={{
                              width: `${100 / Math.max(1, castPages.length)}%`,
                            }}
                            animate={{ x: `${safeCastPage * 100}%` }}
                            transition={{
                              duration: reduced ? 0.08 : 0.45,
                              ease: CINEMA_EASE,
                            }}
                          />
                        </div>
                      </div>
                    </>
                  )}
                </motion.div>

                {/* Stage 5: Sinopsis (Storyline) */}
                <motion.div
                  initial={reduced ? { opacity: 1 } : { opacity: 0, y: 18 }}
                  animate={
                    isLeaving
                      ? { opacity: 0, x: 28 }
                      : { opacity: 1, y: 0, x: 0 }
                  }
                  transition={{
                    duration: reduced ? 0.08 : isLeaving ? 0.2 : 0.52,
                    delay: reduced || isLeaving ? 0 : 0.34,
                    ease: isLeaving ? CINEMA_EXIT : CINEMA_EASE,
                  }}
                  className="border-t border-[#f4efe4]/16 pt-5"
                >
                  <h2 className="text-sm font-bold tracking-[0.04em] text-[#f4efe4]">
                    Sinopsis
                  </h2>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#d7cfbf] sm:text-sm">
                    {detail?.overview?.trim() ||
                      movieSummary?.overview?.trim() ||
                      (isLoading
                        ? 'Memuat sinopsis film dari TMDB...'
                        : 'Sinopsis resmi belum tersedia dari TMDB untuk judul ini.')}
                  </p>
                </motion.div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Showtimes Grouped by Cinema Venue */}
      <section
        id="detail-jadwal"
        aria-labelledby="heading-detail-showtimes"
        className="mx-auto max-w-[1380px] px-5 py-12 md:px-10 md:py-16"
      >
        <Reveal className="flex flex-col justify-between gap-4 border-b border-[#332b1c] pb-6 lg:flex-row lg:items-end">
          <div>
            <h2
              id="heading-detail-showtimes"
              className="font-display text-3xl font-extrabold uppercase leading-none tracking-[-0.01em] text-[#f4efe4] md:text-4xl"
            >
              Pilih Lokasi Bioskop &amp; Jam Tayang
            </h2>
            <p className="mt-2 text-sm text-[#c2b8a3]">
              Klik jam tayang di lokasi bioskop pilihanmu untuk membuka ruang
              kursi 3D POV dan skor kenyamanan.
            </p>
          </div>

          <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:w-auto lg:grid-cols-[210px_270px]">
            <div>
              <label
                htmlFor="detail-city-select"
                className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#e5a32b]"
              >
                Pilih Kota
              </label>
              <div className="relative mt-1">
                <select
                  id="detail-city-select"
                  value={selectedCity}
                  onChange={(e) => {
                    setSelectedCity(e.target.value)
                    setSelectedVenueId('ALL')
                  }}
                  className="min-h-10 w-full appearance-none border border-[#4a3c22] bg-[#1b1812] py-2 pl-3 pr-9 text-xs font-bold text-[#f4efe4] transition-colors hover:border-[#ffc24a] focus:border-[#ffc24a] focus:outline-none"
                >
                  <option value="ALL">
                    Semua Kota ({cities.length} daerah)
                  </option>
                  {cities.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
                <svg
                  aria-hidden="true"
                  width="13"
                  height="13"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="#ffc24a"
                  strokeWidth="2"
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                >
                  <path d="M4 6l4 4 4-4" />
                </svg>
              </div>
            </div>

            <div>
              <label
                htmlFor="detail-venue-select"
                className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#e5a32b]"
              >
                Pilih Bioskop
              </label>
              <div className="relative mt-1">
                <select
                  id="detail-venue-select"
                  value={selectedVenueId}
                  onChange={(e) => setSelectedVenueId(e.target.value)}
                  className="min-h-10 w-full appearance-none border border-[#4a3c22] bg-[#1b1812] py-2 pl-3 pr-9 text-xs font-bold text-[#ffd55a] transition-colors hover:border-[#ffc24a] focus:border-[#ffc24a] focus:outline-none"
                >
                  <option value="ALL" className="bg-[#1b1812] text-[#f4efe4]">
                    Semua Bioskop ({venuesInSelectedCity.length})
                  </option>
                  {venuesInSelectedCity.map((venue) => (
                    <option
                      key={venue.id}
                      value={venue.id}
                      className="bg-[#1b1812] text-[#f4efe4]"
                    >
                      {venue.name}
                    </option>
                  ))}
                </select>
                <svg
                  aria-hidden="true"
                  width="13"
                  height="13"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="#ffc24a"
                  strokeWidth="2"
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                >
                  <path d="M4 6l4 4 4-4" />
                </svg>
              </div>
            </div>
          </div>
        </Reveal>

        {/* Studio Type filter row */}
        <Reveal delay={0.06} y={20}>
          <div
            role="tablist"
            aria-label="Filter tipe studio"
            className="mt-4 flex flex-wrap gap-1.5"
          >
            {STUDIO_FILTERS.map((tab) => {
              const active = studioFilter === tab.value
              return (
                <button
                  key={tab.value}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setStudioFilter(tab.value)}
                  className={`min-h-9 border px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.07em] transition-colors ${
                    active
                      ? 'border-[#ffc24a] bg-[#2a2110] text-[#ffd55a]'
                      : 'border-[#332b1c] bg-[#1b1812] text-[#c2b8a3] hover:text-[#f4efe4]'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>
        </Reveal>

        {/* Venues + Showtime slots */}
        {groupedVenues.length === 0 ? (
          <div className="mt-6 border border-[#332b1c] bg-[#1b1812] p-6">
            <p className="text-sm text-[#c2b8a3]">
              Belum ada jadwal pada kombinasi kota dan tipe studio ini.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCity('ALL')
                setSelectedVenueId('ALL')
                setStudioFilter('ALL')
              }}
              className="mt-4 inline-flex min-h-10 items-center bg-[#ffc24a] px-4 py-2 text-xs font-bold uppercase tracking-[0.07em] text-[#0b0b0b]"
            >
              Reset Filter Jadwal
            </button>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {groupedVenues.map(({ venue, slots }, idx) => (
              <RevealItem key={venue.id} index={idx}>
                <article className="border border-[#332b1c] bg-[#1b1812] p-5 md:p-6">
                  <div className="flex flex-col justify-between gap-2 border-b border-[#2d2518] pb-4 sm:flex-row sm:items-end">
                    <div>
                      <h3 className="font-display text-2xl font-bold uppercase text-[#f4efe4]">
                        {venue.name}
                      </h3>
                      <p className="mt-1 text-xs text-[#c2b8a3]">
                        {venue.address}
                      </p>
                    </div>
                    <span className="text-xs font-bold uppercase tracking-[0.07em] text-[#e5a32b]">
                      {venue.city}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                    {slots.map((slot) => (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={!movieSummary}
                        onClick={() => {
                          if (movieSummary) onPickShowtime(movieSummary, slot)
                        }}
                        className="group flex min-h-16 flex-col justify-between border border-[#453821] bg-[#12100c] p-3 text-left transition-colors duration-150 hover:border-[#ffc24a] hover:bg-[#2a2110]"
                      >
                        <div className="tabular flex items-center justify-between gap-2">
                          <span className="text-base font-extrabold text-[#f4efe4] group-hover:text-[#ffd55a]">
                            {slot.timeLabel}
                          </span>
                          <span className="text-[11px] font-bold uppercase text-[#e5a32b]">
                            {slot.studioType}
                          </span>
                        </div>
                        <div className="tabular mt-2 flex items-center justify-between gap-2 text-[11px] text-[#c2b8a3]">
                          <span>{formatRupiah(slot.basePrice)}</span>
                          <span className="text-[#ffc24a]">
                            POV {slot.bestSeatScore}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </article>
              </RevealItem>
            ))}
          </div>
        )}
      </section>

      {/* In-Page YouTube Trailer Player Modal */}
      <AnimatePresence>
        {trailerOpen && trailer && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Trailer ${movieSummary?.title ?? 'Film'}`}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-10"
          >
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setTrailerOpen(false)}
              className="fixed inset-0 bg-[#080705]/90"
            />
            <motion.div
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
              transition={{
                duration: reduced ? 0.08 : 0.22,
                ease: CINEMA_EASE,
              }}
              className="relative z-10 w-full max-w-4xl border border-[#4a3c22] bg-[#12100c]"
            >
              <div className="flex items-center justify-between border-b border-[#332b1c] px-4 py-3">
                <span className="font-display text-xl font-bold uppercase text-[#f4efe4]">
                  Trailer: {movieSummary?.title}
                </span>
                <button
                  type="button"
                  onClick={() => setTrailerOpen(false)}
                  className="min-h-9 border border-[#4a3c22] px-3 text-xs font-bold uppercase tracking-[0.07em] text-[#f4efe4] hover:border-[#ffc24a] hover:text-[#ffd55a]"
                >
                  Tutup
                </button>
              </div>
              <div className="aspect-video w-full bg-black">
                <iframe
                  title={`Trailer ${movieSummary?.title ?? ''}`}
                  src={`https://www.youtube.com/embed/${trailer.key}?autoplay=1&rel=0`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}
