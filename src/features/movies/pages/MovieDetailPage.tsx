import { useEffect, useMemo, useState } from 'react'
import { ApertureReveal, Reveal, RevealItem } from '@/components/motion/Reveal'
import {
  buildShowtimesForMovie,
  CINEMA_VENUES,
  formatRupiah,
} from '@/features/booking/data/localSeed'
import { getMovieDetail, getTmdbImageUrl } from '@/lib/tmdb'
import type { StudioFilter } from '@/stores/useCatalogStore'
import type { ShowtimeItem } from '@/types/cinema'
import type { TmdbMovieDetail, TmdbMovieSummary } from '@/types/tmdb'

interface MovieDetailPageProps {
  movieId: number
  initialMovie?: TmdbMovieSummary
  onBack: () => void
  onPickShowtime: (movie: TmdbMovieSummary, showtime: ShowtimeItem) => void
  onGoStudios: () => void
}

const STUDIO_FILTERS: { value: StudioFilter; label: string }[] = [
  { value: 'ALL', label: 'Semua Studio' },
  { value: 'IMAX', label: 'IMAX' },
  { value: 'DOLBY', label: 'Dolby Atmos' },
  { value: 'PREMIERE', label: 'Premiere' },
  { value: 'REGULAR', label: 'Regular' },
]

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
  const [selectedCity, setSelectedCity] = useState<string>('ALL')
  const [studioFilter, setStudioFilter] = useState<StudioFilter>('ALL')

  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setErrorMessage(null)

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

    return () => controller.abort()
  }, [movieId])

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
      }
    }
    return initialMovie ?? null
  }, [detail, initialMovie])

  const allShowtimes = useMemo(
    () => buildShowtimesForMovie(movieId),
    [movieId],
  )

  const cities = useMemo(
    () => Array.from(new Set(CINEMA_VENUES.map((v) => v.city))),
    [],
  )

  const groupedVenues = useMemo(() => {
    return CINEMA_VENUES.filter(
      (venue) => selectedCity === 'ALL' || venue.city === selectedCity,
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
  }, [allShowtimes, selectedCity, studioFilter])

  const backdropUrl = getTmdbImageUrl(
    detail?.backdrop_path ?? initialMovie?.backdrop_path,
    'w1280',
  )
  const posterUrl = getTmdbImageUrl(
    detail?.poster_path ?? initialMovie?.poster_path,
    'w500',
  )
  const trailer = detail?.videos?.results?.find(
    (v) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser'),
  )

  return (
    <div className="min-h-screen bg-[#12100c] pt-[74px] text-[#f4efe4] md:pt-[84px]">
      {/* Backdrop Header */}
      <section className="relative overflow-hidden border-b border-[#332b1c] bg-[#16130e]">
        {backdropUrl && (
          <div aria-hidden="true" className="absolute inset-0">
            <img
              src={backdropUrl}
              alt=""
              width={1280}
              height={720}
              className="h-full w-full object-cover opacity-22"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#12100c] via-[#12100c]/82 to-[#12100c]/55" />
          </div>
        )}

        <div className="relative z-10 mx-auto max-w-[1380px] px-5 py-8 md:px-10 md:py-12">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex min-h-10 items-center gap-2 border border-[#4a3c22] bg-[#12100c]/90 px-4 py-2 text-xs font-bold uppercase tracking-[0.07em] text-[#f4efe4] transition-colors hover:border-[#ffc24a] hover:text-[#ffd55a]"
            >
              <span>Kembali ke Daftar Film</span>
            </button>

            <button
              type="button"
              onClick={onGoStudios}
              className="inline-flex min-h-10 items-center border border-[#332b1c] bg-[#1b1812]/90 px-4 py-2 text-xs font-semibold uppercase tracking-[0.06em] text-[#e5a32b] transition-colors hover:border-[#ffc24a]"
            >
              Lihat Semua Lokasi Bioskop
            </button>
          </div>

          {errorMessage && !movieSummary ? (
            <div role="alert" className="border border-[#9a6a12] bg-[#1b1812] p-6">
              <h1 className="font-display text-3xl font-bold uppercase text-[#ffc24a]">
                Gagal Memuat Detail Film
              </h1>
              <p className="mt-2 text-sm text-[#f4efe4]">{errorMessage}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-7 md:grid-cols-[240px_1fr] lg:gap-10">
              <Reveal immediate y={12}>
                <div className="aspect-[2/3] w-[200px] overflow-hidden border border-[#3b311f] bg-[#1b1812] md:w-[240px]">
                  {posterUrl ? (
                    <img
                      src={posterUrl}
                      alt={`Poster film ${movieSummary?.title ?? ''}`}
                      width={500}
                      height={750}
                      fetchPriority="high"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center p-4 text-center text-xs text-[#c2b8a3]">
                      {isLoading ? 'Memuat poster...' : 'Poster belum tersedia'}
                    </div>
                  )}
                </div>
              </Reveal>

              <div className="flex flex-col justify-between gap-6">
                <div>
                  <ApertureReveal delay={0.04}>
                    <h1 className="font-display text-4xl font-extrabold uppercase leading-[0.94] tracking-[-0.02em] text-[#f4efe4] md:text-6xl">
                      {movieSummary?.title ?? 'Memuat Detail Film...'}
                    </h1>
                  </ApertureReveal>

                  <Reveal immediate delay={0.1} y={10}>
                    <div className="tabular mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-bold uppercase tracking-[0.06em] text-[#e5a32b]">
                      {movieSummary && (
                        <span>
                          TMDB {movieSummary.vote_average.toFixed(1)} / 10
                        </span>
                      )}
                      {detail?.runtime ? (
                        <span className="text-[#f4efe4]">
                          {detail.runtime} Menit
                        </span>
                      ) : null}
                      {movieSummary?.release_date && (
                        <span className="text-[#c2b8a3]">
                          Rilis {movieSummary.release_date}
                        </span>
                      )}
                    </div>

                    {detail?.genres && detail.genres.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {detail.genres.map((genre) => (
                          <span
                            key={genre.id}
                            className="border border-[#3b311f] bg-[#1b1812] px-3 py-1 text-xs font-semibold text-[#f4efe4]"
                          >
                            {genre.name}
                          </span>
                        ))}
                      </div>
                    )}

                    <p className="mt-5 max-w-[68ch] text-sm leading-relaxed text-[#d7cfbf] md:text-base">
                      {detail?.overview?.trim() ||
                        movieSummary?.overview?.trim() ||
                        (isLoading
                          ? 'Memuat sinopsis dan daftar pemeran dari TMDB...'
                          : 'Sinopsis belum tersedia dari TMDB untuk judul ini.')}
                    </p>

                    {detail?.credits?.cast && detail.credits.cast.length > 0 && (
                      <div className="mt-5 border-t border-[#332b1c] pt-4 text-xs text-[#c2b8a3]">
                        <span className="font-bold uppercase tracking-[0.06em] text-[#f4efe4]">
                          Pemeran Utama:{' '}
                        </span>
                        {detail.credits.cast
                          .slice(0, 6)
                          .map((c) => c.name)
                          .join(', ')}
                      </div>
                    )}
                  </Reveal>
                </div>

                <Reveal
                  immediate
                  delay={0.16}
                  y={10}
                  className="flex flex-wrap items-center gap-3"
                >
                  {movieSummary && allShowtimes[0] && (
                    <button
                      type="button"
                      onClick={() =>
                        onPickShowtime(movieSummary, allShowtimes[0])
                      }
                      className="inline-flex min-h-11 items-center bg-[#ffc24a] px-6 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-[#0b0b0b] transition-colors hover:bg-[#ffd55a]"
                    >
                      Langsung Pilih Kursi 3D ({allShowtimes[0].timeLabel})
                    </button>
                  )}

                  {trailer && (
                    <a
                      href={`https://www.youtube.com/watch?v=${trailer.key}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-11 items-center border border-[#ffc24a] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-[#ffd55a] transition-colors hover:bg-[#ffc24a] hover:text-[#0b0b0b]"
                    >
                      Tonton Trailer di YouTube
                    </a>
                  )}
                </Reveal>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Showtimes Grouped by Cinema Venue */}
      <section
        aria-labelledby="heading-detail-showtimes"
        className="mx-auto max-w-[1380px] px-5 py-12 md:px-10 md:py-16"
      >
        <div className="flex flex-col justify-between gap-4 border-b border-[#332b1c] pb-6 lg:flex-row lg:items-end">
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

          <div className="flex flex-wrap items-center gap-2">
            {/* City filter */}
            <div
              role="group"
              aria-label="Filter kota bioskop"
              className="flex flex-wrap gap-1.5"
            >
              <button
                type="button"
                onClick={() => setSelectedCity('ALL')}
                className={`min-h-9 border px-3 py-1.5 text-xs font-bold uppercase tracking-[0.06em] ${
                  selectedCity === 'ALL'
                    ? 'border-[#ffc24a] bg-[#ffc24a] text-[#0b0b0b]'
                    : 'border-[#332b1c] bg-[#1b1812] text-[#f4efe4] hover:border-[#c88a1e]'
                }`}
              >
                Semua Kota
              </button>
              {cities.map((city) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => setSelectedCity(city)}
                  className={`min-h-9 border px-3 py-1.5 text-xs font-bold uppercase tracking-[0.06em] ${
                    selectedCity === city
                      ? 'border-[#ffc24a] bg-[#ffc24a] text-[#0b0b0b]'
                      : 'border-[#332b1c] bg-[#1b1812] text-[#f4efe4] hover:border-[#c88a1e]'
                  }`}
                >
                  {city}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Studio Type filter row */}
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
    </div>
  )
}
