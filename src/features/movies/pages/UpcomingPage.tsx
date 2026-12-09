import { useEffect, useMemo, useState } from 'react'
import { ApertureReveal, Reveal, RevealItem } from '@/components/motion/Reveal'
import { getTmdbImageUrl } from '@/lib/tmdb'
import { TMDB_GENRE_ID_MAP, type TmdbMovieSummary } from '@/types/tmdb'

interface UpcomingPageProps {
  movies: TmdbMovieSummary[]
  isLoading: boolean
  errorMessage: string | null
  onRetry: () => void
  onOpenMovieDetail: (movie: TmdbMovieSummary) => void
  onGoHome: () => void
}

const REMINDER_STORAGE_KEY = 'nontonin:upcoming-reminders:v1'

function formatIndonesianDate(isoDate: string): string {
  if (!isoDate) return 'Tanggal menyusul'
  const parsed = new Date(`${isoDate}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return isoDate
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed)
}

function readSavedReminders(): number[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(REMINDER_STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is number => typeof item === 'number')
  } catch {
    return []
  }
}

export function UpcomingPage({
  movies,
  isLoading,
  errorMessage,
  onRetry,
  onOpenMovieDetail,
  onGoHome,
}: UpcomingPageProps) {
  const [selectedGenreId, setSelectedGenreId] = useState<number | 'ALL'>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [onlySaved, setOnlySaved] = useState(false)
  const [savedIds, setSavedIds] = useState<number[]>(() => readSavedReminders())

  useEffect(() => {
    try {
      window.localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(savedIds))
    } catch {
      // Ignore storage quota errors
    }
  }, [savedIds])

  const toggleReminder = (movieId: number) => {
    setSavedIds((prev) =>
      prev.includes(movieId)
        ? prev.filter((id) => id !== movieId)
        : [...prev, movieId],
    )
  }

  const sortedMovies = useMemo(() => {
    return [...movies].sort((a, b) => {
      if (!a.release_date) return 1
      if (!b.release_date) return -1
      return a.release_date.localeCompare(b.release_date)
    })
  }, [movies])

  const availableGenres = useMemo(() => {
    const counts = new Map<number, number>()
    for (const movie of sortedMovies) {
      for (const gid of movie.genre_ids) {
        if (TMDB_GENRE_ID_MAP[gid]) {
          counts.set(gid, (counts.get(gid) ?? 0) + 1)
        }
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([id, count]) => ({
        id,
        name: TMDB_GENRE_ID_MAP[id],
        count,
      }))
  }, [sortedMovies])

  const filteredMovies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return sortedMovies.filter((movie) => {
      if (onlySaved && !savedIds.includes(movie.id)) return false
      if (
        selectedGenreId !== 'ALL' &&
        !movie.genre_ids.includes(selectedGenreId)
      ) {
        return false
      }
      if (!q) return true
      return (
        movie.title.toLowerCase().includes(q) ||
        movie.original_title.toLowerCase().includes(q)
      )
    })
  }, [sortedMovies, selectedGenreId, searchQuery, onlySaved, savedIds])

  const showSpotlight =
    !isLoading &&
    !errorMessage &&
    selectedGenreId === 'ALL' &&
    !searchQuery.trim() &&
    !onlySaved &&
    filteredMovies.length > 0

  const spotlightMovie = showSpotlight ? filteredMovies[0] : null
  const gridMovies = showSpotlight ? filteredMovies.slice(1) : filteredMovies

  return (
    <div className="min-h-screen bg-[#12100c] pt-[74px] text-[#f4efe4] md:pt-[84px]">
      <section className="mx-auto max-w-[1380px] px-5 py-10 md:px-10 md:py-14">
        {/* Page Header + Search */}
        <Reveal className="flex flex-col justify-between gap-6 border-b border-[#332b1c] pb-7 lg:flex-row lg:items-end">
          <div>
            <ApertureReveal delay={0.04}>
              <h1 className="font-display text-4xl font-extrabold uppercase leading-none tracking-[-0.02em] text-[#f4efe4] md:text-6xl">
                Segera Hadir di Bioskop
              </h1>
            </ApertureReveal>
            <p className="mt-3 max-w-[64ch] text-sm leading-relaxed text-[#c2b8a3] md:text-base">
              Jadwal rilis mendatang dari TMDB wilayah Indonesia, diurutkan
              berdasarkan tanggal tayang terdekat. Buka detail film untuk
              membaca sinopsis, daftar pemeran, trailer, atau simpan pengingat
              lokal di peramban ini.
            </p>
          </div>

          <div className="w-full max-w-sm">
            <label
              htmlFor="upcoming-search-input"
              className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#c2b8a3]"
            >
              Cari Judul Mendatang
            </label>
            <div className="mt-1.5 flex items-center border border-[#3b311f] bg-[#1b1812] focus-within:border-[#ffc24a]">
              <input
                id="upcoming-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ketik judul film..."
                className="min-h-11 w-full bg-transparent px-3.5 text-sm text-[#f4efe4] placeholder:text-[#968d7a] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="px-3 text-xs font-bold uppercase text-[#ffc24a] hover:text-[#ffd55a]"
                >
                  Hapus
                </button>
              )}
            </div>
          </div>
        </Reveal>

        {/* Genre & Saved Filter Bar */}
        {!isLoading && !errorMessage && sortedMovies.length > 0 && (
          <Reveal
            delay={0.06}
            y={20}
            className="mt-6 flex flex-wrap items-center justify-between gap-3"
          >
            <div
              role="group"
              aria-label="Filter genre film mendatang"
              className="flex flex-wrap gap-1.5"
            >
              <button
                type="button"
                onClick={() => {
                  setSelectedGenreId('ALL')
                  setOnlySaved(false)
                }}
                className={`min-h-10 border px-4 py-2 text-xs font-bold uppercase tracking-[0.07em] transition-colors ${
                  selectedGenreId === 'ALL' && !onlySaved
                    ? 'border-[#ffc24a] bg-[#ffc24a] text-[#0b0b0b]'
                    : 'border-[#332b1c] bg-[#1b1812] text-[#f4efe4] hover:border-[#c88a1e]'
                }`}
              >
                Semua ({sortedMovies.length})
              </button>
              {availableGenres.map((genre) => (
                <button
                  key={genre.id}
                  type="button"
                  onClick={() => {
                    setSelectedGenreId(genre.id)
                    setOnlySaved(false)
                  }}
                  className={`min-h-10 border px-4 py-2 text-xs font-bold uppercase tracking-[0.07em] transition-colors ${
                    selectedGenreId === genre.id && !onlySaved
                      ? 'border-[#ffc24a] bg-[#ffc24a] text-[#0b0b0b]'
                      : 'border-[#332b1c] bg-[#1b1812] text-[#f4efe4] hover:border-[#c88a1e]'
                  }`}
                >
                  {genre.name} ({genre.count})
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setOnlySaved((prev) => !prev)}
              aria-pressed={onlySaved}
              className={`tabular min-h-10 border px-4 py-2 text-xs font-bold uppercase tracking-[0.07em] transition-colors ${
                onlySaved
                  ? 'border-[#ffc24a] bg-[#ffc24a] text-[#0b0b0b]'
                  : 'border-[#4a3c22] bg-[#1b1812] text-[#ffd55a] hover:border-[#ffc24a]'
              }`}
            >
              Pengingat Tersimpan ({savedIds.length})
            </button>
          </Reveal>
        )}

        {/* Loading State */}
        {isLoading && (
          <div className="mt-8 space-y-6" role="status">
            <p className="text-xs font-medium text-[#c2b8a3]">
              Mengambil jadwal rilis mendatang dari TMDB Indonesia...
            </p>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-5">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={`up-page-sk-${idx}`}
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
            <h2 className="font-display text-2xl font-bold uppercase text-[#ffc24a]">
              Gagal Memuat Daftar Segera Hadir
            </h2>
            <p className="mt-2 max-w-[62ch] text-sm text-[#f4efe4]">
              {errorMessage}
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-5 inline-flex min-h-11 items-center bg-[#ffc24a] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-[#0b0b0b] hover:bg-[#ffd55a]"
            >
              Muat Ulang Daftar
            </button>
          </div>
        )}

        {/* Empty Filter / Saved State */}
        {!isLoading && !errorMessage && filteredMovies.length === 0 && (
          <div className="mt-8 border border-[#332b1c] bg-[#1b1812] p-8">
            <h2 className="font-display text-2xl font-bold uppercase text-[#f4efe4]">
              {onlySaved
                ? 'Belum Ada Pengingat Film Tersimpan'
                : 'Tidak Ada Film Mendatang yang Cocok'}
            </h2>
            <p className="mt-2 max-w-[58ch] text-sm text-[#c2b8a3]">
              {onlySaved
                ? 'Klik tombol Ingatkan pada film yang kamu tunggu untuk menyimpannya di daftar pantauan lokal peramban ini.'
                : 'Coba ubah kata kunci pencarian atau pilih filter Semua untuk melihat seluruh jadwal rilis TMDB.'}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedGenreId('ALL')
                  setSearchQuery('')
                  setOnlySaved(false)
                }}
                className="inline-flex min-h-11 items-center bg-[#ffc24a] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-[#0b0b0b] hover:bg-[#ffd55a]"
              >
                Tampilkan Semua Rilis
              </button>
              <button
                type="button"
                onClick={onGoHome}
                className="inline-flex min-h-11 items-center border border-[#4a3c22] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-[#f4efe4] hover:border-[#ffc24a] hover:text-[#ffd55a]"
              >
                Lihat Sedang Tayang
              </button>
            </div>
          </div>
        )}

        {/* Spotlight Next Upcoming Release */}
        {spotlightMovie && (
          <Reveal className="mt-8">
            <article className="grid grid-cols-1 gap-6 border border-[#3b311f] bg-[#1b1812] p-5 md:p-7 lg:grid-cols-12 lg:gap-8">
              <div className="lg:col-span-3">
                <button
                  type="button"
                  onClick={() => onOpenMovieDetail(spotlightMovie)}
                  aria-label={`Buka detail ${spotlightMovie.title}`}
                  className="block aspect-[2/3] w-full max-w-[260px] overflow-hidden border border-[#332b1c] bg-[#12100c]"
                >
                  {getTmdbImageUrl(spotlightMovie.poster_path, 'w500') ? (
                    <img
                      src={getTmdbImageUrl(spotlightMovie.poster_path, 'w500')!}
                      alt={`Poster ${spotlightMovie.title}`}
                      width={342}
                      height={513}
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs text-[#c2b8a3]">
                      Poster belum tersedia
                    </div>
                  )}
                </button>
              </div>

              <div className="flex flex-col justify-between gap-5 lg:col-span-9">
                <div>
                  <h2 className="font-display text-3xl font-extrabold uppercase leading-tight text-[#f4efe4] md:text-5xl">
                    <button
                      type="button"
                      onClick={() => onOpenMovieDetail(spotlightMovie)}
                      className="text-left hover:text-[#ffc24a]"
                    >
                      {spotlightMovie.title}
                    </button>
                  </h2>

                  <div className="tabular mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold uppercase tracking-[0.06em] text-[#c2b8a3]">
                    <span className="text-[#ffc24a]">
                      Rilis {formatIndonesianDate(spotlightMovie.release_date)}
                    </span>
                    {spotlightMovie.genre_ids
                      .map((id) => TMDB_GENRE_ID_MAP[id])
                      .filter(Boolean)
                      .slice(0, 3)
                      .map((g) => (
                        <span key={g}>{g}</span>
                      ))}
                    {spotlightMovie.vote_average > 0 && (
                      <span>
                        TMDB {spotlightMovie.vote_average.toFixed(1)} / 10
                      </span>
                    )}
                  </div>

                  <p className="mt-4 max-w-[66ch] text-sm leading-relaxed text-[#d7cfbf] md:text-base">
                    {spotlightMovie.overview?.trim() ||
                      'Sinopsis lengkap berbahasa Indonesia belum tersedia di TMDB. Buka halaman detail film untuk melihat daftar pemeran, trailer resmi, dan simulasi studio.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-[#2d2518] pt-5">
                  <button
                    type="button"
                    onClick={() => onOpenMovieDetail(spotlightMovie)}
                    className="inline-flex min-h-11 items-center bg-[#ffc24a] px-6 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-[#0b0b0b] transition-colors hover:bg-[#ffd55a]"
                  >
                    Lihat Detail Film
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleReminder(spotlightMovie.id)}
                    aria-pressed={savedIds.includes(spotlightMovie.id)}
                    className={`inline-flex min-h-11 items-center border px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em] transition-colors ${
                      savedIds.includes(spotlightMovie.id)
                        ? 'border-[#ffc24a] bg-[#2a2110] text-[#ffd55a]'
                        : 'border-[#4a3c22] bg-[#12100c] text-[#f4efe4] hover:border-[#ffc24a]'
                    }`}
                  >
                    {savedIds.includes(spotlightMovie.id)
                      ? 'Tersimpan di Pengingat'
                      : 'Simpan Pengingat'}
                  </button>
                </div>
              </div>
            </article>
          </Reveal>
        )}

        {/* Full Upcoming Poster Grid */}
        {!isLoading && !errorMessage && gridMovies.length > 0 && (
          <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
            {gridMovies.map((movie, idx) => {
              const posterUrl = getTmdbImageUrl(movie.poster_path, 'w342')
              const isSaved = savedIds.includes(movie.id)
              const genres = movie.genre_ids
                .map((id) => TMDB_GENRE_ID_MAP[id])
                .filter(Boolean)
                .slice(0, 2)
                .join(' · ')

              return (
                <RevealItem key={movie.id} index={idx} className="h-full">
                  <article className="group flex h-full flex-col justify-between border border-[#2d2518] bg-[#1b1812] p-3 transition-colors duration-200 hover:border-[#c88a1e]">
                    <div>
                      <button
                        type="button"
                        onClick={() => onOpenMovieDetail(movie)}
                        aria-label={`Buka detail ${movie.title}`}
                        className="block aspect-[2/3] w-full overflow-hidden border border-[#2d2518] bg-[#12100c]"
                      >
                        {posterUrl ? (
                          <img
                            src={posterUrl}
                            alt={`Poster ${movie.title}`}
                            width={342}
                            height={513}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center p-4 text-center text-xs text-[#c2b8a3]">
                            Poster belum tersedia
                          </div>
                        )}
                      </button>

                      <div className="tabular mt-3 text-[11px] font-bold uppercase tracking-[0.06em] text-[#e5a32b]">
                        {formatIndonesianDate(movie.release_date)}
                      </div>

                      <h2 className="mt-1 line-clamp-2 font-display text-xl font-bold uppercase leading-tight text-[#f4efe4] sm:text-2xl">
                        <button
                          type="button"
                          onClick={() => onOpenMovieDetail(movie)}
                          className="text-left transition-colors hover:text-[#ffc24a]"
                        >
                          {movie.title}
                        </button>
                      </h2>

                      {genres && (
                        <p className="mt-1 line-clamp-1 text-xs text-[#c2b8a3]">
                          {genres}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#2d2518] pt-3">
                      <button
                        type="button"
                        onClick={() => onOpenMovieDetail(movie)}
                        className="min-h-9 flex-1 border border-[#453821] bg-[#12100c] px-2.5 py-1 text-xs font-bold uppercase tracking-[0.06em] text-[#f4efe4] transition-colors hover:border-[#ffc24a] hover:bg-[#ffc24a] hover:text-[#0b0b0b]"
                      >
                        Detail
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleReminder(movie.id)}
                        aria-pressed={isSaved}
                        className={`min-h-9 border px-2.5 py-1 text-xs font-bold uppercase tracking-[0.06em] transition-colors ${
                          isSaved
                            ? 'border-[#ffc24a] bg-[#2a2110] text-[#ffd55a]'
                            : 'border-[#332b1c] bg-[#12100c] text-[#c2b8a3] hover:border-[#c88a1e] hover:text-[#f4efe4]'
                        }`}
                      >
                        {isSaved ? 'Disimpan' : 'Ingatkan'}
                      </button>
                    </div>
                  </article>
                </RevealItem>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
