import { useState } from 'react'
import { Reveal, RevealItem } from '@/components/motion/Reveal'
import { formatRupiah } from '@/features/booking/data/localSeed'
import { getTmdbImageUrl } from '@/lib/tmdb'
import type { StudioFilter } from '@/stores/useCatalogStore'
import type { ShowtimeItem } from '@/types/cinema'
import { TMDB_GENRE_ID_MAP, type TmdbMovieSummary } from '@/types/tmdb'

export interface CatalogMovieEntry {
  movie: TmdbMovieSummary
  showtimes: ShowtimeItem[]
}

interface MovieCatalogSectionProps {
  entries: CatalogMovieEntry[]
  totalBeforeFilter: number
  studioFilter: StudioFilter
  searchQuery: string
  isLoading: boolean
  errorMessage: string | null
  onResetFilters: () => void
  onRetry: () => void
  onOpenMovieDetail: (movie: TmdbMovieSummary) => void
  onPickShowtime: (movie: TmdbMovieSummary, showtime: ShowtimeItem) => void
}

function getGenreLabels(genreIds: number[]): string[] {
  return genreIds
    .map((id) => TMDB_GENRE_ID_MAP[id])
    .filter((name): name is string => Boolean(name))
    .slice(0, 3)
}

function PosterFrame({
  movie,
  priority = false,
  size = 'w342',
}: {
  movie: TmdbMovieSummary
  priority?: boolean
  size?: 'w342' | 'w500'
}) {
  const posterUrl = getTmdbImageUrl(movie.poster_path, size)
  if (!posterUrl) {
    return (
      <div className="flex aspect-[2/3] w-full flex-col justify-between border border-[#332b1c] bg-[#1b1812] p-4">
        <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#e5a32b]">
          Poster Belum Tersedia
        </span>
        <span className="font-display text-2xl font-bold uppercase leading-tight text-[#f4efe4]">
          {movie.title}
        </span>
      </div>
    )
  }

  return (
    <div className="aspect-[2/3] w-full overflow-hidden bg-[#1b1812]">
      <img
        src={posterUrl}
        alt={`Poster film ${movie.title}`}
        width={size === 'w500' ? 500 : 342}
        height={size === 'w500' ? 750 : 513}
        decoding="async"
        fetchPriority={priority ? 'high' : 'auto'}
        className="h-full w-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
      />
    </div>
  )
}

export function MovieCatalogSection({
  entries,
  totalBeforeFilter,
  studioFilter,
  searchQuery,
  isLoading,
  errorMessage,
  onResetFilters,
  onRetry,
  onOpenMovieDetail,
  onPickShowtime,
}: MovieCatalogSectionProps) {
  const [showAllGrid, setShowAllGrid] = useState(false)
  const leadEntry = entries[0] ?? null
  const allGridEntries = entries.slice(1)
  const gridEntries = showAllGrid
    ? allGridEntries
    : allGridEntries.slice(0, 8)
  const hasActiveFilter =
    studioFilter !== 'ALL' || searchQuery.trim().length > 0

  return (
    <section
      id="sedang-tayang"
      aria-labelledby="heading-sedang-tayang"
      className="mx-auto max-w-[1380px] px-5 py-14 md:px-10 md:py-20"
    >
      {/* Section Header */}
      <Reveal className="flex flex-col justify-between gap-4 border-b border-[#332b1c] pb-6 md:flex-row md:items-end">
        <div>
          <h2
            id="heading-sedang-tayang"
            className="font-display text-4xl font-extrabold uppercase leading-none tracking-[-0.02em] text-[#f4efe4] md:text-5xl"
          >
            Sedang Tayang Hari Ini
          </h2>
          <p className="tabular mt-2.5 text-sm text-[#c2b8a3]">
            {isLoading
              ? 'Memuat daftar film sedang tayang dari TMDB...'
              : hasActiveFilter
                ? `${entries.length} dari ${totalBeforeFilter} film cocok dengan filter aktif`
                : `${entries.length} film sedang tayang di bioskop`}
          </p>
        </div>

        {hasActiveFilter && (
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex min-h-10 shrink-0 items-center border border-[#4a3c22] bg-[#1b1812] px-4 py-2 text-xs font-bold uppercase tracking-[0.07em] text-[#ffd55a] transition-colors hover:border-[#ffc24a] hover:bg-[#ffc24a] hover:text-[#0b0b0b]"
          >
            Tampilkan Semua Film
          </button>
        )}
      </Reveal>

      {/* Loading State */}
      {isLoading && (
        <div role="status" aria-live="polite" className="mt-8 space-y-8">
          <p className="text-sm text-[#c2b8a3]">
            Mengambil poster dan metadata film Indonesia dari TMDB...
          </p>
          <div className="grid grid-cols-1 gap-6 border border-[#2a2317] bg-[#1b1812] p-5 lg:grid-cols-12">
            <div className="aspect-[2/3] w-full bg-[#262118] lg:col-span-3" />
            <div className="space-y-4 lg:col-span-9">
              <div className="h-9 w-2/3 bg-[#262118]" />
              <div className="h-4 w-full bg-[#262118]" />
              <div className="h-4 w-5/6 bg-[#262118]" />
              <div className="mt-6 flex gap-3">
                <div className="h-11 w-28 bg-[#262118]" />
                <div className="h-11 w-28 bg-[#262118]" />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={`sk-${idx}`}
                className="border border-[#2a2317] bg-[#1b1812] p-3"
              >
                <div className="aspect-[2/3] w-full bg-[#262118]" />
                <div className="mt-3 h-5 w-4/5 bg-[#262118]" />
                <div className="mt-2 h-3.5 w-1/2 bg-[#262118]" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Error State */}
      {!isLoading && errorMessage && (
        <div
          role="alert"
          className="mt-8 border border-[#9a6a12] bg-[#1b1812] p-6 md:p-8"
        >
          <h3 className="font-display text-2xl font-bold uppercase text-[#ffc24a]">
            Gagal Memuat Katalog TMDB
          </h3>
          <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-[#f4efe4]">
            {errorMessage} Pastikan variabel{' '}
            <code className="bg-[#12100c] px-1.5 py-0.5 text-xs text-[#ffd55a]">
              VITE_TMDB_READ_ACCESS_TOKEN
            </code>{' '}
            atau{' '}
            <code className="bg-[#12100c] px-1.5 py-0.5 text-xs text-[#ffd55a]">
              VITE_TMDB_API_KEY
            </code>{' '}
            sudah terisi benar di file{' '}
            <code className="bg-[#12100c] px-1.5 py-0.5 text-xs text-[#ffd55a]">
              .env.local
            </code>
            .
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-5 inline-flex min-h-11 items-center bg-[#ffc24a] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-[#0b0b0b] hover:bg-[#ffd55a]"
          >
            Muat Ulang Katalog
          </button>
        </div>
      )}

      {/* Empty Filter State */}
      {!isLoading && !errorMessage && entries.length === 0 && (
        <div className="mt-8 border border-[#332b1c] bg-[#1b1812] p-8 text-left">
          <h3 className="font-display text-2xl font-bold uppercase text-[#f4efe4]">
            Tidak Ada Film yang Cocok
          </h3>
          <p className="mt-2 max-w-[58ch] text-sm text-[#c2b8a3]">
            {searchQuery.trim()
              ? `Tidak ditemukan film dengan judul "${searchQuery.trim()}" pada filter studio ${studioFilter === 'ALL' ? 'Semua Studio' : studioFilter}.`
              : `Belum ada jadwal aktif untuk filter ${studioFilter === 'ALL' ? 'Semua Studio' : `studio ${studioFilter}`} pada daftar tayang saat ini.`}
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-5 inline-flex min-h-11 items-center bg-[#ffc24a] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-[#0b0b0b] hover:bg-[#ffd55a]"
          >
            Tampilkan Semua Film
          </button>
        </div>
      )}

      {/* Asymmetric Spotlight Lead + 4-Column Poster Grid */}
      {!isLoading && !errorMessage && leadEntry && (
        <div className="mt-8 space-y-10">
          {/* Spotlight Lead Film */}
          <Reveal>
            <article className="group grid grid-cols-1 gap-6 border border-[#3b311f] bg-[#1b1812] p-5 transition-colors duration-200 hover:border-[#c88a1e] md:p-7 lg:grid-cols-12 lg:gap-8">
              <div className="lg:col-span-3">
                <button
                  type="button"
                  onClick={() => onOpenMovieDetail(leadEntry.movie)}
                  aria-label={`Buka halaman detail film ${leadEntry.movie.title}`}
                  className="block w-full text-left"
                >
                  <PosterFrame movie={leadEntry.movie} priority size="w500" />
                </button>
              </div>

              <div className="flex flex-col justify-between gap-6 lg:col-span-9">
                <div>
                  <h3 className="font-display text-4xl font-extrabold uppercase leading-[0.96] tracking-[-0.02em] text-[#f4efe4] md:text-5xl">
                    <button
                      type="button"
                      onClick={() => onOpenMovieDetail(leadEntry.movie)}
                      className="text-left transition-colors duration-150 hover:text-[#ffc24a]"
                    >
                      {leadEntry.movie.title}
                    </button>
                  </h3>

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-[#e5a32b]">
                    <span className="tabular">
                      Skor TMDB {leadEntry.movie.vote_average.toFixed(1)} / 10
                    </span>
                    {getGenreLabels(leadEntry.movie.genre_ids).map((genre) => (
                      <span key={genre} className="text-[#c2b8a3]">
                        {genre}
                      </span>
                    ))}
                    {leadEntry.movie.release_date && (
                      <span className="tabular text-[#c2b8a3]">
                        Rilis {leadEntry.movie.release_date}
                      </span>
                    )}
                  </div>

                  <p className="mt-4 max-w-[66ch] text-sm leading-relaxed text-[#d7cfbf] md:text-base">
                    {leadEntry.movie.overview?.trim() ||
                      'Sinopsis bahasa Indonesia belum tersedia di TMDB. Buka detail film untuk melihat pemeran, jadwal tayang, dan pratinjau sudut pandang kursi 3D.'}
                  </p>
                </div>

                <div className="space-y-4 border-t border-[#332b1c] pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-[0.08em] text-[#c2b8a3]">
                      Pilih Jam Tayang untuk Cek POV 3D
                    </span>
                    {leadEntry.showtimes[0] && (
                      <span className="tabular text-xs font-semibold text-[#ffc24a]">
                        Sweet Spot terbaik {leadEntry.showtimes[0].bestSeatCode}{' '}
                        ({leadEntry.showtimes[0].bestSeatScore}/100 · HFOV{' '}
                        {leadEntry.showtimes[0].bestSeatHfov}°)
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2.5">
                    {leadEntry.showtimes.slice(0, 6).map((slot) => (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => onPickShowtime(leadEntry.movie, slot)}
                        className="flex min-h-12 flex-col items-start border border-[#453821] bg-[#12100c] px-4 py-2 text-left transition-colors duration-150 hover:border-[#ffc24a] hover:bg-[#251f13]"
                      >
                        <span className="tabular text-sm font-bold text-[#f4efe4]">
                          {slot.timeLabel} · {slot.studioType}
                        </span>
                        <span className="tabular text-[11px] text-[#c2b8a3]">
                          {slot.venueName.replace('Nontonin ', '')} ·{' '}
                          {formatRupiah(slot.basePrice)}
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => onOpenMovieDetail(leadEntry.movie)}
                      className="inline-flex min-h-11 items-center bg-[#ffc24a] px-6 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-[#0b0b0b] transition-colors duration-150 hover:bg-[#ffd55a]"
                    >
                      Lihat Detail Film &amp; Semua Jadwal
                    </button>
                  </div>
                </div>
              </div>
            </article>
          </Reveal>

          {/* Structured 4-Column Poster Grid for Remaining Now Playing Films */}
          {gridEntries.length > 0 && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
                {gridEntries.map(({ movie, showtimes }, idx) => {
                  const primarySlot = showtimes[0] ?? null
                  const seenTimes = new Set<string>()
                  const distinctPreviewSlots = showtimes
                    .filter((slot) => {
                      if (seenTimes.has(slot.timeLabel)) return false
                      seenTimes.add(slot.timeLabel)
                      return true
                    })
                    .slice(0, 3)
                  return (
                    <RevealItem key={movie.id} index={idx} className="h-full">
                      <article className="group flex h-full flex-col justify-between border border-[#2d2518] bg-[#1b1812] p-3 transition-colors duration-200 hover:border-[#c88a1e]">
                        <div>
                          <button
                            type="button"
                            onClick={() => onOpenMovieDetail(movie)}
                            aria-label={`Buka halaman detail film ${movie.title}`}
                            className="block w-full text-left"
                          >
                            <PosterFrame movie={movie} size="w342" />
                          </button>

                          <h3 className="mt-3 line-clamp-2 font-display text-xl font-bold uppercase leading-tight text-[#f4efe4] sm:text-2xl">
                            <button
                              type="button"
                              onClick={() => onOpenMovieDetail(movie)}
                              className="text-left transition-colors duration-150 hover:text-[#ffc24a]"
                            >
                              {movie.title}
                            </button>
                          </h3>

                          <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-[0.05em] text-[#c2b8a3]">
                            <span className="tabular text-[#e5a32b]">
                              TMDB {movie.vote_average.toFixed(1)}
                            </span>
                            {primarySlot && (
                              <span>{primarySlot.studioType}</span>
                            )}
                          </div>
                        </div>

                        <div className="mt-4 border-t border-[#2d2518] pt-3">
                          <div className="flex flex-wrap gap-1.5">
                            {distinctPreviewSlots.map((slot) => (
                              <button
                                key={slot.id}
                                type="button"
                                onClick={() => onPickShowtime(movie, slot)}
                                title={`${slot.venueName} · ${slot.studioType}`}
                                className="tabular min-h-9 border border-[#3b311f] bg-[#12100c] px-2.5 py-1 text-xs font-semibold text-[#f4efe4] transition-colors duration-150 hover:border-[#ffc24a] hover:text-[#ffd55a]"
                              >
                                {slot.timeLabel}
                              </button>
                            ))}
                          </div>
                        </div>
                      </article>
                    </RevealItem>
                  )
                })}
              </div>

              {allGridEntries.length > 8 && (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAllGrid((prev) => !prev)}
                    className="inline-flex min-h-11 items-center border border-[#4a3c22] bg-[#1b1812] px-6 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-[#f4efe4] transition-colors duration-150 hover:border-[#ffc24a] hover:text-[#ffd55a]"
                  >
                    {showAllGrid
                      ? 'Ringkas Daftar Film'
                      : `Tampilkan Semua Film (${entries.length})`}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
