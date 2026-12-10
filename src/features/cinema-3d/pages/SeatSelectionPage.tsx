import { useEffect, useMemo, useState } from 'react'
import { Reveal } from '@/components/motion/Reveal'
import { BTN_AMBER, BTN_DARK } from '@/components/ui/buttonStyles'
import {
  buildShowtimesForMovie,
  formatRupiah,
  getStudioById,
} from '@/features/cinema-3d/data/localSeed'
import { CinemaPovDemo } from '@/features/cinema-3d/components/CinemaPovDemo'
import { getTmdbImageUrl } from '@/lib/tmdb'
import { useBookingStore } from '@/features/cinema-3d/store/useBookingStore'
import { useCinemaStore } from '@/features/cinema-3d/store/useCinemaStore'
import type { ShowtimeItem } from '@/types/cinema'
import type { PaymentSessionContext } from '@/types/payment'
import type { TmdbMovieSummary } from '@/types/tmdb'

interface SeatSelectionPageProps {
  movie: TmdbMovieSummary | null
  showtime: ShowtimeItem | null
  onChangeShowtime: (movie: TmdbMovieSummary, showtime: ShowtimeItem) => void
  onBackToDetail: () => void
  onProceedToPayment: (session: PaymentSessionContext) => void
}

function generateBookingUuid(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID()
  }
  return '00000000-0000-4000-8000-000000000000'.replace(/[0]/g, () =>
    Math.floor(Math.random() * 16).toString(16),
  )
}

function formatCountdown(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function SeatSelectionPage({
  movie,
  showtime,
  onChangeShowtime,
  onBackToDetail,
  onProceedToPayment,
}: SeatSelectionPageProps) {
  const [lockSecondsLeft, setLockSecondsLeft] = useState<number>(0)
  const seats = useCinemaStore((s) => s.seats)
  const selectedSeatIds = useBookingStore((s) => s.selectedSeatIds)
  const clearSelection = useBookingStore((s) => s.clearSelection)

  const movieShowtimes = useMemo(() => {
    if (!movie) return []
    return buildShowtimesForMovie(movie.id)
  }, [movie])

  const activeShowtime = showtime ?? movieShowtimes[0] ?? null
  const venueShowtimes = useMemo(() => {
    if (!activeShowtime) return movieShowtimes.slice(0, 6)
    return movieShowtimes.filter((s) => s.venueId === activeShowtime.venueId)
  }, [movieShowtimes, activeShowtime])

  const activeStudio = activeShowtime
    ? getStudioById(activeShowtime.studioId)
    : getStudioById(1)

  const selectedSeats = useMemo(
    () => seats.filter((s) => selectedSeatIds.includes(s.id)),
    [seats, selectedSeatIds],
  )

  const totalPrice = useMemo(
    () =>
      selectedSeats.reduce(
        (sum, seat) => sum + activeStudio.basePrice + seat.priceModifier,
        0,
      ),
    [selectedSeats, activeStudio.basePrice],
  )

  useEffect(() => {
    setLockSecondsLeft(0)
  }, [activeShowtime?.id])

  useEffect(() => {
    if (selectedSeatIds.length === 0) setLockSecondsLeft(0)
  }, [selectedSeatIds.length])

  useEffect(() => {
    if (lockSecondsLeft <= 0) return
    const timer = window.setInterval(() => {
      setLockSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [lockSecondsLeft])

  const posterThumb = getTmdbImageUrl(movie?.poster_path, 'w342')

  return (
    <div className="min-h-screen bg-[#12100c] pt-[74px] text-[#f4efe4] md:pt-[84px]">
      <section
        aria-labelledby="seat-page-heading"
        className="mx-auto max-w-[1380px] px-5 py-7 md:px-10 md:py-10"
      >
        <Reveal
          y={20}
          className="mb-5 flex flex-col justify-between gap-4 border border-[#332b1c] bg-[#1b1812] p-4 lg:flex-row lg:items-center"
        >
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={onBackToDetail}
              className={`${BTN_DARK} inline-flex min-h-10 shrink-0 items-center px-3.5 py-2 text-xs font-bold uppercase tracking-[0.06em]`}
            >
              <span className="relative z-[1]">Kembali</span>
            </button>

            {posterThumb && (
              <div className="hidden aspect-[2/3] w-11 shrink-0 overflow-hidden border border-[#332b1c] sm:block">
                <img
                  src={posterThumb}
                  alt={movie ? `Poster ${movie.title}` : 'Poster film'}
                  width={44}
                  height={66}
                  className="h-full w-full object-cover"
                />
              </div>
            )}

            <div className="min-w-0">
              <h1
                id="seat-page-heading"
                className="truncate font-display text-2xl font-extrabold uppercase leading-none text-[#f4efe4] md:text-3xl"
              >
                {movie ? movie.title : 'Pilih Kursi 3D'}
              </h1>
              <p className="tabular mt-1 text-xs text-[#c2b8a3]">
                {activeShowtime
                  ? `${activeShowtime.venueName} · ${activeShowtime.studioName} (${activeShowtime.studioType}) · ${activeShowtime.timeLabel} · ${formatRupiah(activeShowtime.basePrice)}`
                  : `${activeStudio.name} (${activeStudio.studioType})`}
              </p>
            </div>
          </div>

          {movie && venueShowtimes.length > 0 && (
            <div
              role="group"
              aria-label="Ganti jam tayang di bioskop ini"
              className="flex flex-wrap items-center gap-1.5"
            >
              {venueShowtimes.map((slot) => {
                const isCurrent = activeShowtime?.id === slot.id
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => onChangeShowtime(movie, slot)}
                    className={`tabular min-h-9 border px-2.5 py-1 text-xs font-bold transition-colors ${isCurrent
                      ? 'border-[#ffc24a] bg-[#ffc24a] text-[#0b0b0b]'
                      : 'border-[#3b311f] bg-[#12100c] text-[#f4efe4] hover:border-[#ffc24a]'
                      }`}
                  >
                    {slot.timeLabel} · {slot.studioType}
                  </button>
                )
              })}
            </div>
          )}
        </Reveal>

        <Reveal delay={0.06} y={24}>
          <CinemaPovDemo
            studioId={activeShowtime?.studioId}
            movieId={movie?.id}
            movieTitle={movie?.title}
            showtimeKey={activeShowtime?.id}
            timeLabel={activeShowtime?.timeLabel}
            showtimeLabel={
              activeShowtime
                ? `${activeShowtime.timeLabel} · ${activeShowtime.studioType}`
                : undefined
            }
            seedNumber={
              movie && activeShowtime ? movie.id + activeShowtime.studioId : 101
            }
          />
        </Reveal>

        {/* Checkout Hold Summary */}
        <Reveal
          delay={0.08}
          y={22}
          className="mt-5 flex flex-col justify-between gap-4 border border-[#332b1c] bg-[#1b1812] p-4 sm:flex-row sm:items-center"
        >
          <div className="space-y-1">
            <div className="text-xs font-bold uppercase tracking-[0.07em] text-[#e5a32b]">
              Ringkasan Pemesanan
            </div>
            <p className="tabular text-sm text-[#f4efe4]">
              {selectedSeats.length > 0 ? (
                <>
                  Kursi{' '}
                  <strong>
                    {selectedSeats.map((s) => s.seatCode).join(', ')}
                  </strong>{' '}
                  ({selectedSeats.length} tiket) · Total{' '}
                  <strong className="text-[#ffc24a]">
                    {formatRupiah(totalPrice)}
                  </strong>
                </>
              ) : (
                'Pilih hingga 6 kursi tersedia di denah 2D atau ruang 3D untuk menghitung total.'
              )}
            </p>
            {lockSecondsLeft > 0 && (
              <p className="tabular text-xs font-semibold text-[#ffd55a]">
                Kursi dikunci sementara selama{' '}
                {formatCountdown(lockSecondsLeft)}.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {selectedSeats.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  clearSelection()
                  setLockSecondsLeft(0)
                }}
                className={`${BTN_DARK} inline-flex min-h-11 items-center justify-center px-4 py-2 text-xs font-bold uppercase tracking-[0.07em]`}
              >
                <span className="relative z-[1]">Kosongkan</span>
              </button>
            )}
            <button
              type="button"
              disabled={selectedSeats.length === 0 || lockSecondsLeft > 0}
              onClick={() => setLockSecondsLeft(600)}
              className={`${BTN_DARK} tabular inline-flex min-h-11 items-center justify-center px-5 py-2.5 text-xs font-bold uppercase tracking-[0.07em]`}
            >
              <span className="relative z-[1]">
                {lockSecondsLeft > 0
                  ? `Terkunci ${formatCountdown(lockSecondsLeft)}`
                  : 'Kunci Kursi 10 Menit'}
              </span>
            </button>
            <button
              type="button"
              disabled={selectedSeats.length === 0}
              onClick={() => {
                const effectiveSeconds =
                  lockSecondsLeft > 0 ? lockSecondsLeft : 600
                if (lockSecondsLeft === 0) {
                  setLockSecondsLeft(effectiveSeconds)
                }
                const bookingId = generateBookingUuid()
                const bookingCode = `NTN-${bookingId.slice(0, 6).toUpperCase()}`
                onProceedToPayment({
                  bookingId,
                  bookingCode,
                  movie,
                  showtime: activeShowtime,
                  studio: activeStudio,
                  seatIds: selectedSeats.map((s) => s.id),
                  seatCodes: selectedSeats.map((s) => s.seatCode),
                  seatDetails: selectedSeats,
                  subtotalAmount: totalPrice,
                  expiresAt: new Date(
                    Date.now() + effectiveSeconds * 1000,
                  ).toISOString(),
                })
              }}
              className={`${BTN_AMBER} inline-flex min-h-11 items-center justify-center px-6 py-2.5 text-xs font-bold uppercase tracking-[0.07em]`}
            >
              <span className="relative z-[1]">Lanjut ke Pembayaran</span>
            </button>
          </div>
        </Reveal>
      </section>
    </div>
  )
}
