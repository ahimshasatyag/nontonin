import { useMemo, useState } from 'react'
import { Reveal } from '@/components/motion/Reveal'
import {
  buildShowtimesForMovie,
  CINEMA_VENUES,
  formatRupiah,
  getStudioById,
} from '@/features/booking/data/localSeed'
import { getTmdbImageUrl } from '@/lib/tmdb'
import type { ShowtimeItem } from '@/types/cinema'
import type { TmdbMovieSummary } from '@/types/tmdb'

interface HomeVenueScheduleSectionProps {
  nowPlaying: TmdbMovieSummary[]
  isLoading: boolean
  onOpenMovieDetail: (movie: TmdbMovieSummary) => void
  onPickShowtime: (movie: TmdbMovieSummary, showtime: ShowtimeItem) => void
  onGoStudios: () => void
}

export function HomeVenueScheduleSection({
  nowPlaying,
  isLoading,
  onOpenMovieDetail,
  onPickShowtime,
  onGoStudios,
}: HomeVenueScheduleSectionProps) {
  const [activeVenueId, setActiveVenueId] = useState<string>(CINEMA_VENUES[0].id)

  const activeVenue = useMemo(
    () =>
      CINEMA_VENUES.find((venue) => venue.id === activeVenueId) ??
      CINEMA_VENUES[0],
    [activeVenueId],
  )

  const activeVenueStudios = useMemo(
    () => activeVenue.studioIds.map((id) => getStudioById(id)),
    [activeVenue],
  )

  const venueMovies = useMemo(() => {
    const list: { movie: TmdbMovieSummary; showtimes: ShowtimeItem[] }[] = []
    for (const movie of nowPlaying.slice(0, 8)) {
      const venueSlots = buildShowtimesForMovie(movie.id).filter(
        (slot) => slot.venueId === activeVenue.id,
      )
      if (venueSlots.length > 0) {
        list.push({ movie, showtimes: venueSlots })
      }
      if (list.length >= 4) break
    }
    return list
  }, [nowPlaying, activeVenue.id])

  return (
    <section
      aria-labelledby="heading-jadwal-lokasi"
      className="mx-auto max-w-[1380px] px-5 py-14 md:px-10 md:py-20"
    >
      <Reveal className="flex flex-col justify-between gap-4 pb-7 lg:flex-row lg:items-end">
        <div>
          <h2
            id="heading-jadwal-lokasi"
            className="font-display text-4xl font-extrabold uppercase leading-none tracking-[-0.02em] text-[#f4efe4] md:text-5xl"
          >
            Jadwal per Lokasi Bioskop
          </h2>
          <p className="mt-2.5 max-w-[62ch] text-sm text-[#c2b8a3]">
            Pilih cabang Nontonin untuk memeriksa jam tayang hari ini dan buka
            pratinjau kursi 3D langsung dari studio yang tersedia (jadwal
            simulasi lokal).
          </p>
        </div>

        <button
          type="button"
          onClick={onGoStudios}
          className="inline-flex min-h-11 shrink-0 items-center border border-[#4a3c22] bg-[#1b1812] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-[#f4efe4] transition-colors hover:border-[#ffc24a] hover:text-[#ffd55a]"
        >
          Semua Lokasi Bioskop ({CINEMA_VENUES.length})
        </button>
      </Reveal>

      {/* Venue Selector Strip */}
      <Reveal delay={0.05} y={22}>
        <div
          role="tablist"
          aria-label="Pilih lokasi bioskop Nontonin"
          className="flex flex-wrap gap-1.5 border-b border-[#332b1c] pb-5"
        >
        {CINEMA_VENUES.map((venue) => {
          const selected = venue.id === activeVenue.id
          return (
            <button
              key={venue.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveVenueId(venue.id)}
              className={`min-h-11 border px-4 py-2 text-left text-xs font-bold uppercase tracking-[0.07em] transition-colors ${
                selected
                  ? 'border-[#ffc24a] bg-[#ffc24a] text-[#0b0b0b]'
                  : 'border-[#332b1c] bg-[#1b1812] text-[#f4efe4] hover:border-[#c88a1e]'
              }`}
            >
              <span>{venue.name.replace('Nontonin ', '')}</span>
              <span
                className={`ml-2 text-[10px] font-semibold ${
                  selected ? 'text-[#2b200a]' : 'text-[#c2b8a3]'
                }`}
              >
                {venue.city}
              </span>
            </button>
          )
        })}
        </div>
      </Reveal>

      {/* Asymmetric Split: Venue Metadata (Left) + Live Schedule Ledger (Right) */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Reveal delay={0.06} y={24} wrapperClassName="lg:col-span-4" className="h-full">
          <aside className="flex h-full flex-col justify-between gap-5 border border-[#332b1c] bg-[#1b1812] p-5 md:p-6">
          <div>
            <h3 className="font-display text-3xl font-extrabold uppercase leading-tight text-[#f4efe4]">
              {activeVenue.name}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#c2b8a3]">
              {activeVenue.address}
            </p>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {activeVenue.facilities.map((facility) => (
                <span
                  key={facility}
                  className="border border-[#3b311f] bg-[#12100c] px-2.5 py-1 text-[11px] font-semibold text-[#d7cfbf]"
                >
                  {facility}
                </span>
              ))}
            </div>

            <div className="mt-5 border-t border-[#2d2518] pt-4">
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#e5a32b]">
                Studio Tersedia di Lokasi Ini
              </div>
              <ul className="mt-2.5 space-y-2 text-xs text-[#d7cfbf]">
                {activeVenueStudios.map((studio) => (
                  <li
                    key={studio.id}
                    className="tabular flex items-center justify-between border-b border-[#262015] pb-1.5 last:border-b-0 last:pb-0"
                  >
                    <span className="font-semibold text-[#f4efe4]">
                      {studio.name} · {studio.studioType}
                    </span>
                    <span className="text-[#c2b8a3]">
                      {studio.screenWidth}m × {studio.screenHeight}m ·{' '}
                      {formatRupiah(studio.basePrice)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <button
            type="button"
            onClick={onGoStudios}
            className="inline-flex min-h-11 w-full items-center justify-center border border-[#4a3c22] bg-[#12100c] px-4 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-[#f4efe4] transition-colors hover:border-[#ffc24a] hover:bg-[#ffc24a] hover:text-[#0b0b0b]"
          >
            Lihat Spesifikasi Lengkap Cabang
          </button>
          </aside>
        </Reveal>

        <Reveal delay={0.12} y={24} wrapperClassName="lg:col-span-8" className="h-full">
          <div className="h-full border border-[#332b1c] bg-[#1b1812] p-5 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2d2518] pb-3.5">
            <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[#e5a32b]">
              Tayang Hari Ini di {activeVenue.name}
            </h3>
            <span className="tabular text-xs text-[#c2b8a3]">
              {venueMovies.length} film pilihan
            </span>
          </div>

          {isLoading && venueMovies.length === 0 ? (
            <div className="mt-4 space-y-3" role="status">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={`vs-sk-${idx}`}
                  className="h-24 border border-[#2d2518] bg-[#12100c]"
                />
              ))}
            </div>
          ) : venueMovies.length === 0 ? (
            <p className="mt-4 text-sm text-[#c2b8a3]">
              Jadwal film untuk lokasi ini akan muncul setelah katalog TMDB
              selesai dimuat.
            </p>
          ) : (
            <div className="divide-y divide-[#2d2518]">
              {venueMovies.map(({ movie, showtimes }) => {
                const thumb = getTmdbImageUrl(movie.poster_path, 'w342')
                return (
                  <div
                    key={`${activeVenue.id}-${movie.id}`}
                    className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <button
                        type="button"
                        onClick={() => onOpenMovieDetail(movie)}
                        aria-label={`Buka detail ${movie.title}`}
                        className="aspect-[2/3] w-[54px] shrink-0 overflow-hidden border border-[#332b1c] bg-[#12100c]"
                      >
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={`Poster ${movie.title}`}
                            width={54}
                            height={81}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[10px] text-[#c2b8a3]">
                            Film
                          </div>
                        )}
                      </button>

                      <div className="min-w-0">
                        <h4 className="truncate font-display text-2xl font-bold uppercase leading-tight text-[#f4efe4]">
                          <button
                            type="button"
                            onClick={() => onOpenMovieDetail(movie)}
                            className="text-left hover:text-[#ffc24a]"
                          >
                            {movie.title}
                          </button>
                        </h4>
                        <div className="tabular mt-1 text-xs text-[#c2b8a3]">
                          TMDB {movie.vote_average.toFixed(1)} · Sweet Spot{' '}
                          {showtimes[0]?.bestSeatCode ?? 'E6'} (
                          {showtimes[0]?.bestSeatScore ?? 100}/100)
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 sm:justify-end">
                      {showtimes.slice(0, 4).map((slot) => (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => onPickShowtime(movie, slot)}
                          className="tabular min-h-10 border border-[#453821] bg-[#12100c] px-3 py-1.5 text-left transition-colors hover:border-[#ffc24a] hover:bg-[#ffc24a] hover:text-[#0b0b0b]"
                        >
                          <span className="block text-xs font-bold leading-none">
                            {slot.timeLabel}
                          </span>
                          <span className="mt-1 block text-[10px] font-semibold uppercase opacity-80">
                            {slot.studioType}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          </div>
        </Reveal>
      </div>
    </section>
  )
}
