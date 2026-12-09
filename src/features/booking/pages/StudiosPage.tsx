import { useMemo, useState } from 'react'
import { ApertureReveal, Reveal, RevealItem } from '@/components/motion/Reveal'
import {
  buildShowtimesForMovie,
  CINEMA_VENUES,
  formatRupiah,
  getStudioById,
  getStudioSeats,
} from '@/features/booking/data/localSeed'
import { getTmdbImageUrl } from '@/lib/tmdb'
import type { ShowtimeItem } from '@/types/cinema'
import type { TmdbMovieSummary } from '@/types/tmdb'

interface StudiosPageProps {
  nowPlaying: TmdbMovieSummary[]
  onOpenMovieDetail: (movie: TmdbMovieSummary) => void
  onPickShowtime: (movie: TmdbMovieSummary, showtime: ShowtimeItem) => void
}

export function StudiosPage({
  nowPlaying,
  onOpenMovieDetail,
  onPickShowtime,
}: StudiosPageProps) {
  const [selectedCity, setSelectedCity] = useState<string>('ALL')
  const [selectedVenueId, setSelectedVenueId] = useState<string>('ALL')

  const cities = useMemo(
    () => Array.from(new Set(CINEMA_VENUES.map((v) => v.city))),
    [],
  )

  const venuesInSelectedCity = useMemo(
    () =>
      CINEMA_VENUES.filter(
        (v) => selectedCity === 'ALL' || v.city === selectedCity,
      ),
    [selectedCity],
  )

  const filteredVenues = useMemo(
    () =>
      venuesInSelectedCity.filter(
        (v) => selectedVenueId === 'ALL' || v.id === selectedVenueId,
      ),
    [venuesInSelectedCity, selectedVenueId],
  )

  const moviesByVenue = useMemo(() => {
    const map = new Map<
      string,
      { movie: TmdbMovieSummary; showtimes: ShowtimeItem[] }[]
    >()
    for (const venue of CINEMA_VENUES) {
      map.set(venue.id, [])
    }
    for (const movie of nowPlaying.slice(0, 8)) {
      const slots = buildShowtimesForMovie(movie.id)
      for (const venue of CINEMA_VENUES) {
        const venueSlots = slots.filter((s) => s.venueId === venue.id)
        if (venueSlots.length > 0) {
          map.get(venue.id)?.push({ movie, showtimes: venueSlots })
        }
      }
    }
    return map
  }, [nowPlaying])

  return (
    <div className="min-h-screen bg-[#12100c] pt-[74px] text-[#f4efe4] md:pt-[84px]">
      <section className="mx-auto max-w-[1380px] px-5 py-10 md:px-10 md:py-14">
        <Reveal className="flex flex-col justify-between gap-5 border-b border-[#332b1c] pb-7 lg:flex-row lg:items-end">
          <div>
            <ApertureReveal delay={0.04}>
              <h1 className="font-display text-4xl font-extrabold uppercase leading-none tracking-[-0.02em] text-[#f4efe4] md:text-6xl">
                Lokasi Bioskop &amp; Studio
              </h1>
            </ApertureReveal>
            <p className="mt-3 max-w-[64ch] text-sm leading-relaxed text-[#c2b8a3] md:text-base">
              Pilih lokasi bioskop Nontonin untuk melihat spesifikasi ukuran
              layar, tipe studio, kapasitas kursi, dan jadwal film yang sedang
              tayang hari ini (data lokasi simulasi lokal).
            </p>
          </div>

          <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:w-auto lg:grid-cols-[220px_280px]">
            <div>
              <label
                htmlFor="studio-city-select"
                className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#e5a32b]"
              >
                Pilih Kota
              </label>
              <div className="relative mt-1">
                <select
                  id="studio-city-select"
                  value={selectedCity}
                  onChange={(e) => {
                    setSelectedCity(e.target.value)
                    setSelectedVenueId('ALL')
                  }}
                  className="min-h-11 w-full appearance-none border border-[#4a3c22] bg-[#1b1812] py-2 pl-3.5 pr-9 text-xs font-bold text-[#f4efe4] transition-colors hover:border-[#ffc24a] focus:border-[#ffc24a] focus:outline-none"
                >
                  <option value="ALL">
                    Semua Kota ({cities.length} daerah)
                  </option>
                  {cities.map((city) => {
                    const count = CINEMA_VENUES.filter(
                      (v) => v.city === city,
                    ).length
                    return (
                      <option key={city} value={city}>
                        {city} ({count} bioskop)
                      </option>
                    )
                  })}
                </select>
                <svg
                  aria-hidden="true"
                  width="14"
                  height="14"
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
                htmlFor="studio-venue-select"
                className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#e5a32b]"
              >
                Pilih Bioskop
              </label>
              <div className="relative mt-1">
                <select
                  id="studio-venue-select"
                  value={selectedVenueId}
                  onChange={(e) => setSelectedVenueId(e.target.value)}
                  className="min-h-11 w-full appearance-none border border-[#4a3c22] bg-[#1b1812] py-2 pl-3.5 pr-9 text-xs font-bold text-[#ffd55a] transition-colors hover:border-[#ffc24a] focus:border-[#ffc24a] focus:outline-none"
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
                  width="14"
                  height="14"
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

        {/* Venue Cards */}
        <div className="mt-8 space-y-8">
          {filteredVenues.map((venue, vIdx) => {
            const studios = venue.studioIds.map((id) => getStudioById(id))
            const venueMovies = (moviesByVenue.get(venue.id) ?? []).slice(0, 4)

            return (
              <RevealItem key={venue.id} index={vIdx}>
                <article className="border border-[#332b1c] bg-[#1b1812] p-5 md:p-7">
                  {/* Venue Header */}
                  <div className="flex flex-col justify-between gap-4 border-b border-[#2d2518] pb-5 md:flex-row md:items-start">
                    <div>
                      <h2 className="font-display text-3xl font-extrabold uppercase leading-tight text-[#f4efe4] md:text-4xl">
                        {venue.name}
                      </h2>
                      <p className="mt-1.5 text-sm text-[#c2b8a3]">
                        {venue.address}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {venue.facilities.map((fac) => (
                          <span
                            key={fac}
                            className="border border-[#3b311f] bg-[#12100c] px-2.5 py-1 text-[11px] font-semibold text-[#d7cfbf]"
                          >
                            {fac}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="tabular shrink-0 text-left md:text-right">
                      <div className="text-xs font-bold uppercase tracking-[0.08em] text-[#ffc24a]">
                        {venue.city}
                      </div>
                      <div className="mt-1 text-xs text-[#c2b8a3]">
                        {studios.length} Ruang Studio Aktif
                      </div>
                    </div>
                  </div>

                  {/* Studio Rooms Specs */}
                  <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {studios.map((st) => {
                      const seatCount = getStudioSeats(st.id).length
                      return (
                        <div
                          key={`${venue.id}-${st.id}`}
                          className="border border-[#332b1c] bg-[#12100c] p-3.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-xl font-bold uppercase text-[#f4efe4]">
                              {st.name}
                            </span>
                            <span className="bg-[#2a2110] px-2 py-0.5 text-[11px] font-bold uppercase text-[#ffd55a]">
                              {st.studioType}
                            </span>
                          </div>
                          <div className="tabular mt-2.5 space-y-1 text-xs text-[#c2b8a3]">
                            <div>
                              Layar {st.screenWidth}m × {st.screenHeight}m ·{' '}
                              {seatCount} kursi
                            </div>
                            <div className="font-semibold text-[#f4efe4]">
                              Tiket {formatRupiah(st.basePrice)}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  {/* Movies Playing at This Venue */}
                  {venueMovies.length > 0 && (
                    <div className="mt-6 border-t border-[#2d2518] pt-5">
                      <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[#e5a32b]">
                        Sedang Tayang di {venue.name}
                      </h3>

                      <div className="mt-3.5 grid grid-cols-1 gap-3 md:grid-cols-2">
                        {venueMovies.map(({ movie, showtimes }) => {
                          const thumb = getTmdbImageUrl(movie.poster_path, 'w342')
                          return (
                            <div
                              key={`${venue.id}-${movie.id}`}
                              className="flex gap-3.5 border border-[#2d2518] bg-[#12100c] p-3"
                            >
                              <button
                                type="button"
                                onClick={() => onOpenMovieDetail(movie)}
                                aria-label={`Buka detail ${movie.title}`}
                                className="aspect-[2/3] w-[62px] shrink-0 overflow-hidden border border-[#332b1c] bg-[#1b1812]"
                              >
                                {thumb ? (
                                  <img
                                    src={thumb}
                                    alt={`Poster ${movie.title}`}
                                    width={62}
                                    height={93}
                                    decoding="async"
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center text-[10px] text-[#c2b8a3]">
                                    Film
                                  </div>
                                )}
                              </button>

                              <div className="flex min-w-0 flex-1 flex-col justify-between">
                                <div>
                                  <h4 className="truncate font-display text-xl font-bold uppercase text-[#f4efe4]">
                                    <button
                                      type="button"
                                      onClick={() => onOpenMovieDetail(movie)}
                                      className="text-left hover:text-[#ffc24a]"
                                    >
                                      {movie.title}
                                    </button>
                                  </h4>
                                  <div className="tabular text-[11px] text-[#c2b8a3]">
                                    TMDB {movie.vote_average.toFixed(1)}
                                  </div>
                                </div>

                                <div className="mt-2.5 flex flex-wrap gap-1.5">
                                  {showtimes.slice(0, 4).map((slot) => (
                                    <button
                                      key={slot.id}
                                      type="button"
                                      onClick={() => onPickShowtime(movie, slot)}
                                      className="tabular min-h-8 border border-[#453821] bg-[#1b1812] px-2.5 py-1 text-xs font-bold text-[#f4efe4] transition-colors hover:border-[#ffc24a] hover:bg-[#ffc24a] hover:text-[#0b0b0b]"
                                    >
                                      {slot.timeLabel} · {slot.studioType}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </article>
              </RevealItem>
            )
          })}
        </div>
      </section>
    </div>
  )
}
