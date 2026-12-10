import { useEffect, useMemo, useState } from 'react'
import nontoninLogo from '@/assets/nontonin.png'
import { formatRupiah } from '@/features/cinema-3d/data/localSeed'
import { fetchTicketDetailByBookingId } from '@/features/payment/services/paymentService'
import {
  buildTicketFromHistoryItem,
  isTicketIncomplete,
  SAMPLE_TICKET_DATA,
  type TicketPrintData,
  useTicketStore,
} from '@/features/ticket/store/useTicketStore'
import type { PaymentSessionContext } from '@/types/payment'

interface TicketPrintPageProps {
  bookingId?: string
  paymentSession?: PaymentSessionContext | null
  onBack: () => void
}

interface BarcodeBar {
  x: number
  width: number
}

function buildDeterministicBarcode(code: string): {
  bars: BarcodeBar[]
  totalWidth: number
} {
  const clean = (code || 'NTN-0000').toUpperCase()
  const widths: number[] = [3, 1.5, 4, 1.5, 2]

  for (let i = 0; i < clean.length; i += 1) {
    const charCode = clean.charCodeAt(i)
    const a = ((charCode * 7 + i * 3) % 3) + 1.5
    const b = ((charCode * 5 + i * 11) % 3) + 1.5
    const c = ((charCode * 13 + i) % 2) + 1.5
    widths.push(a, b, c)
  }

  widths.push(2, 1.5, 4, 1.5, 3.5)

  const bars: BarcodeBar[] = []
  let cursor = 8
  for (let i = 0; i < widths.length; i += 1) {
    const w = widths[i]
    if (i % 2 === 0) {
      bars.push({ x: cursor, width: w })
    }
    cursor += w + 1.4
  }

  return { bars, totalWidth: Math.ceil(cursor + 8) }
}

function deriveFallbackFromSession(
  session: PaymentSessionContext | null | undefined,
): TicketPrintData | null {
  if (!session) return null
  const today = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date())

  return {
    bookingId: session.bookingId,
    bookingCode: session.bookingCode,
    orderId: session.bookingId,
    movieTitle: session.movie?.title ?? 'Tiket Bioskop Nontonin',
    venueName: session.showtime?.venueName ?? 'Nontonin Cinema',
    studioName: session.showtime?.studioName ?? 'Studio 01',
    studioType: session.showtime?.studioType ?? 'REGULAR',
    dateLabel: today,
    showtimeLabel: session.showtime?.timeLabel
      ? `${session.showtime.timeLabel} WIB`
      : '-',
    seatCodes: session.seatCodes.length ? session.seatCodes : ['-'],
    totalAmount: session.subtotalAmount,
    paymentMethodLabel: 'Sesi Pemesanan',
    paidAt: null,
    statusLabel: 'Menunggu Pembayaran',
    isSamplePreview: false,
  }
}

export function TicketPrintPage({
  bookingId,
  paymentSession,
  onBack,
}: TicketPrintPageProps) {
  const activeTicket = useTicketStore((s) => s.activeTicket)
  const setActiveTicket = useTicketStore((s) => s.setActiveTicket)
  const [isHydrating, setIsHydrating] = useState(false)

  useEffect(() => {
    if (!bookingId || bookingId === 'preview') return
    const matchesStore =
      activeTicket && activeTicket.bookingId === bookingId
    if (matchesStore && !isTicketIncomplete(activeTicket)) {
      return
    }

    let cancelled = false
    setIsHydrating(true)
    void fetchTicketDetailByBookingId(bookingId)
      .then((detail) => {
        if (cancelled || !detail) return
        setActiveTicket(buildTicketFromHistoryItem(detail))
      })
      .finally(() => {
        if (!cancelled) setIsHydrating(false)
      })

    return () => {
      cancelled = true
    }
  }, [bookingId, activeTicket, setActiveTicket])

  const ticket = useMemo<TicketPrintData>(() => {
    if (
      activeTicket &&
      (!bookingId || activeTicket.bookingId === bookingId)
    ) {
      return activeTicket
    }
    const fromSession = deriveFallbackFromSession(paymentSession)
    if (fromSession && (!bookingId || fromSession.bookingId === bookingId)) {
      return fromSession
    }
    return SAMPLE_TICKET_DATA
  }, [activeTicket, bookingId, paymentSession])

  const barcode = useMemo(
    () => buildDeterministicBarcode(ticket.bookingCode),
    [ticket.bookingCode],
  )

  const seatSummary = ticket.seatCodes.join(', ')
  const ticketCount =
    ticket.seatCodes.filter((code) => code && code !== '-').length || 1

  return (
    <div className="min-h-screen bg-[#12100c] pb-16 pt-[88px] text-base text-[#f4efe4] md:pt-[104px] print:min-h-0 print:bg-white print:p-0 print:text-[#0b0b0b]">
      {/* Top Action Bar (hidden when printing) */}
      <div className="mx-auto max-w-[880px] px-5 sm:px-8 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#332b1c] pb-5">
          <div>
            <p className="font-display text-2xl font-extrabold uppercase leading-none tracking-[-0.01em] text-[#f4efe4]">
              Cetak Tiket Nontonin
            </p>
            <p className="mt-1 text-xs text-[#c2b8a3]">
              {isHydrating
                ? 'Memuat detail film, jadwal, dan kursi dari transaksi...'
                : ticket.isSamplePreview
                  ? 'Pratinjau tata letak cetak tiket bioskop (contoh data)'
                  : `Kode booking ${ticket.bookingCode} siap dicetak di kertas A4`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex min-h-11 items-center justify-center gap-2 border border-[#4a3c22] bg-[#1b1812] px-4 text-xs font-bold uppercase tracking-[0.08em] text-[#f4efe4] transition-colors hover:border-[#ffc24a] hover:text-[#ffd55a] active:bg-[#241e14]"
            >
              <svg
                aria-hidden="true"
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
              >
                <path d="M19 12H5" />
                <path d="M12 19l-7-7 7-7" />
              </svg>
              <span>Kembali</span>
            </button>
            <button
              type="button"
              disabled={isHydrating}
              onClick={() => window.print()}
              className="inline-flex min-h-11 items-center justify-center gap-2 bg-[#ffc24a] px-5 text-xs font-bold uppercase tracking-[0.08em] text-[#0b0b0b] transition-colors hover:bg-[#ffd55a] active:bg-[#e5a32b] disabled:bg-[#332b1c] disabled:text-[#8c8270]"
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
                <path d="M6 9V3h12v6" />
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                <rect x="6" y="14" width="12" height="7" />
              </svg>
              <span>Cetak Tiket (A4)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Printable Cinema Ticket (sits cleanly on white A4 paper when printed) */}
      <div className="mx-auto mt-8 flex max-w-[880px] flex-col items-center px-5 sm:px-8 print:mt-0 print:max-w-none print:bg-white print:px-0">
        <article
          aria-label={`Tiket Bioskop Nontonin ${ticket.movieTitle}`}
          className="ticket-print-sheet relative w-full max-w-[820px] overflow-hidden border border-[#4a3c22] bg-[#1b1812] text-[#f4efe4] print:max-w-full print:border-[#332b1c]"
        >
          {/* Top Sun Amber Projection Hairline */}
          <div aria-hidden="true" className="h-[4px] w-full bg-[#ffc24a]" />

          <div className="grid grid-cols-1 md:grid-cols-[1fr_252px] print:grid-cols-[1fr_228px]">
            {/* Left Section: Main Ticket Details */}
            <div className="relative p-6 sm:p-8 print:p-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#332b1c] pb-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden border border-[#4a3c22] bg-[#12100c]">
                    <img
                      src={nontoninLogo}
                      alt="Logo Nontonin"
                      width={88}
                      height={88}
                      fetchPriority="high"
                      className="h-[88px] w-[88px] max-w-none shrink-0 object-contain"
                    />
                  </div>
                  <div>
                    <span className="block font-display text-3xl font-extrabold uppercase leading-none tracking-[0.04em] text-[#ffd55a]">
                      NONTONIN
                    </span>
                    <span className="mt-1 block text-[11px] font-bold uppercase tracking-[0.08em] text-[#c2b8a3]">
                      E-Ticket Bioskop
                    </span>
                  </div>
                </div>

                <div className="text-left sm:text-right">
                  <span className="inline-block bg-[#ffc24a] px-3 py-1 text-xs font-bold uppercase tracking-[0.08em] text-[#0b0b0b]">
                    {ticket.studioType}
                  </span>
                  <p className="tabular mt-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#e5a32b]">
                    Status: {ticket.statusLabel}
                  </p>
                </div>
              </div>

              {/* Dominant Movie Title (H1) */}
              <div className="mt-6">
                <h1 className="font-display text-5xl font-extrabold uppercase leading-[0.94] tracking-[-0.02em] text-[#f4efe4] sm:text-6xl print:text-5xl">
                  {ticket.movieTitle}
                </h1>
                <p className="mt-2.5 text-base text-[#c2b8a3]">
                  {ticket.venueName}
                </p>
              </div>

              {/* Core Screening Metadata Grid */}
              <dl className="mt-6 grid grid-cols-2 gap-x-5 gap-y-4 border-y border-[#332b1c] py-5 sm:grid-cols-4 print:grid-cols-4">
                <div>
                  <dt className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#c2b8a3]">
                    Tanggal
                  </dt>
                  <dd className="tabular mt-1 text-sm font-bold text-[#f4efe4]">
                    {ticket.dateLabel}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#c2b8a3]">
                    Jam Tayang
                  </dt>
                  <dd className="tabular mt-1 text-sm font-bold text-[#ffd55a]">
                    {ticket.showtimeLabel}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#c2b8a3]">
                    Studio
                  </dt>
                  <dd className="tabular mt-1 text-sm font-bold text-[#f4efe4]">
                    {ticket.studioName}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#c2b8a3]">
                    Kursi
                  </dt>
                  <dd className="tabular mt-1 text-sm font-bold text-[#ffc24a]">
                    {seatSummary}
                  </dd>
                </div>
              </dl>

              {/* Booking Summary Strip */}
              <div className="mt-5 flex flex-wrap items-end justify-between gap-4 text-xs">
                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#c2b8a3]">
                    Kode Booking
                  </span>
                  <h2 className="tabular mt-1 font-display text-2xl font-extrabold uppercase tracking-[0.06em] text-[#f4efe4]">
                    {ticket.bookingCode}
                  </h2>
                </div>

                <div className="text-left sm:text-right">
                  <span className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#c2b8a3]">
                    Total Pembayaran ({ticketCount} Tiket ·{' '}
                    {ticket.paymentMethodLabel})
                  </span>
                  <span className="tabular mt-1 block font-display text-2xl font-extrabold text-[#ffd55a]">
                    {formatRupiah(ticket.totalAmount)}
                  </span>
                </div>
              </div>
            </div>

            {/* Right Section: Perforated Stub + Barcode */}
            <div className="relative flex flex-col justify-between border-t border-dashed border-[#6e4a0d] bg-[#14110d] p-6 md:border-l md:border-t-0 print:border-l print:border-t-0 print:p-5">
              {/* Cutout notches match screen dark canvas (#12100c) and white A4 paper (print:bg-white) */}
              <span
                aria-hidden="true"
                className="absolute -left-[11px] -top-[11px] h-[22px] w-[22px] rounded-full border border-[#4a3c22] bg-[#12100c] md:-left-[11px] md:-top-[13px] print:-left-[11px] print:-top-[13px] print:bg-white"
              />
              <span
                aria-hidden="true"
                className="absolute -right-[11px] -top-[11px] h-[22px] w-[22px] rounded-full border border-[#4a3c22] bg-[#12100c] md:-bottom-[13px] md:-left-[11px] md:right-auto md:top-auto print:-bottom-[13px] print:-left-[11px] print:right-auto print:top-auto print:bg-white"
              />

              <div className="flex items-center justify-between gap-3 md:flex-col md:items-start print:flex-col print:items-start">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden border border-[#332b1c] bg-[#1b1812]">
                    <img
                      src={nontoninLogo}
                      alt=""
                      width={64}
                      height={64}
                      className="h-[64px] w-[64px] max-w-none shrink-0 object-contain"
                    />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#c2b8a3]">
                      Pintu Masuk
                    </p>
                    <p className="tabular text-sm font-bold text-[#ffd55a]">
                      {ticket.studioName} · {ticket.showtimeLabel}
                    </p>
                  </div>
                </div>

                <div className="border border-[#332b1c] bg-[#1b1812] px-3 py-1.5 md:mt-3 md:w-full print:mt-3 print:w-full">
                  <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#c2b8a3]">
                    Nomor Kursi
                  </p>
                  <p className="tabular font-display text-2xl font-extrabold leading-tight text-[#ffc24a]">
                    {seatSummary}
                  </p>
                </div>
              </div>

              <div className="mt-6">
                <div className="border border-[#4a3c22] bg-[#f4efe4] px-3.5 py-3 text-[#0b0b0b]">
                  <svg
                    role="img"
                    aria-label={`Barcode tiket ${ticket.bookingCode}`}
                    viewBox={`0 0 ${barcode.totalWidth} 64`}
                    width={barcode.totalWidth}
                    height={64}
                    shapeRendering="crispEdges"
                    className="h-16 w-full"
                  >
                    <rect
                      x="0"
                      y="0"
                      width={barcode.totalWidth}
                      height="64"
                      fill="#f4efe4"
                    />
                    <g fill="#0b0b0b">
                      {barcode.bars.map((bar, idx) => (
                        <rect
                          key={idx}
                          x={bar.x}
                          y={4}
                          width={bar.width}
                          height={56}
                        />
                      ))}
                    </g>
                  </svg>
                  <p className="tabular mt-1.5 text-center text-[11px] font-bold tracking-[0.2em] text-[#0b0b0b]">
                    {ticket.bookingCode}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  )
}
