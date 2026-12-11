import { Reveal, RevealItem } from '@/components/motion/Reveal'
import { BTN_AMBER } from '@/components/ui/buttonStyles'
import { getTmdbImageUrl } from '@/lib/tmdb'
import { TMDB_GENRE_ID_MAP, type TmdbMovieSummary } from '@/types/tmdb'

interface HomeUpcomingPreviewSectionProps {
  movies: TmdbMovieSummary[]
  isLoading: boolean
  onInspectMovie: (movie: TmdbMovieSummary) => void
  onGoUpcoming: () => void
}

function formatIndonesianDate(isoDate: string): string {
  if (!isoDate) return 'Jadwal menyusul'
  const parsed = new Date(`${isoDate}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return isoDate
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed)
}

export function HomeUpcomingPreviewSection({
  movies,
  isLoading,
  onInspectMovie,
  onGoUpcoming,
}: HomeUpcomingPreviewSectionProps) {
  const previewMovies = movies.slice(0, 4)

  return (
    <section
      aria-labelledby="heading-cuplikan-segera"
      className="mx-auto max-w-[1380px] border-t border-[#332b1c] px-5 py-14 md:px-10 md:py-20"
    >
      <Reveal className="flex flex-col justify-between gap-4 pb-8 md:flex-row md:items-end">
        <div>
          <h2
            id="heading-cuplikan-segera"
            className="font-display text-4xl font-extrabold uppercase leading-none tracking-[-0.02em] text-[#f4efe4] md:text-5xl"
          >
            Segera Hadir di Bioskop
          </h2>
          <p className="mt-2.5 max-w-[60ch] text-sm text-[#c2b8a3]">
            Cuplikan empat rilis terdekat dari TMDB Indonesia. Buka halaman
            khusus Segera Hadir untuk memfilter genre dan menyimpan pengingat
            film.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoUpcoming}
          className={`${BTN_AMBER} inline-flex min-h-11 shrink-0 items-center px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em]`}
        >
          <span className="relative z-[1]">
            Semua Segera Hadir{movies.length > 0 ? ` (${movies.length})` : ''}
          </span>
        </button>
      </Reveal>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" role="status">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={`up-prev-sk-${idx}`}
              className="border border-[#2a2317] bg-[#1b1812] p-3"
            >
              <div className="aspect-[2/3] w-full bg-[#262118]" />
              <div className="mt-3 h-4 w-3/4 bg-[#262118]" />
            </div>
          ))}
        </div>
      ) : previewMovies.length === 0 ? (
        <div className="border border-[#332b1c] bg-[#1b1812] p-6 text-sm text-[#c2b8a3]">
          Daftar rilis mendatang dari TMDB belum tersedia saat ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {previewMovies.map((movie, idx) => {
            const thumb92 = getTmdbImageUrl(movie.poster_path, 'w92')
            const thumb154 = getTmdbImageUrl(movie.poster_path, 'w154')
            const thumb = thumb154 ?? thumb92
            const thumbSrcSet =
              thumb92 && thumb154 ? `${thumb92} 92w, ${thumb154} 154w` : undefined
            const genres = movie.genre_ids
              .map((id) => TMDB_GENRE_ID_MAP[id])
              .filter(Boolean)
              .slice(0, 2)
              .join(' · ')

            return (
              <RevealItem key={movie.id} index={idx}>
                <article className="group flex h-full gap-3.5 border border-[#2d2518] bg-[#1b1812] p-3 transition-colors hover:border-[#c88a1e]">
                  <button
                    type="button"
                    onClick={() => onInspectMovie(movie)}
                    aria-label={`Buka detail ${movie.title}`}
                    className="aspect-[2/3] w-[76px] shrink-0 overflow-hidden border border-[#2d2518] bg-[#12100c]"
                  >
                    {thumb ? (
                      <img
                        src={thumb}
                        srcSet={thumbSrcSet}
                        sizes="76px"
                        alt={`Poster ${movie.title}`}
                        width={76}
                        height={114}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] text-[#c2b8a3]">
                        Film
                      </div>
                    )}
                  </button>

                  <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                    <div>
                      <div className="tabular text-[11px] font-bold uppercase tracking-[0.06em] text-[#e5a32b]">
                        {formatIndonesianDate(movie.release_date)}
                      </div>
                      <h3 className="mt-1 line-clamp-2 font-display text-xl font-bold uppercase leading-tight text-[#f4efe4]">
                        <button
                          type="button"
                          onClick={() => onInspectMovie(movie)}
                          className="link-underline-inline text-left hover:text-[#ffc24a]"
                        >
                          {movie.title}
                        </button>
                      </h3>
                      {genres && (
                        <p className="mt-1 line-clamp-1 text-xs text-[#c2b8a3]">
                          {genres}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onInspectMovie(movie)}
                      className="link-underline-smooth mt-3 self-start py-0.5 text-xs font-bold uppercase tracking-[0.07em] text-[#ffd55a] hover:text-[#ffc24a]"
                    >
                      Lihat Detail
                    </button>
                  </div>
                </article>
              </RevealItem>
            )
          })}
        </div>
      )}
    </section>
  )
}
