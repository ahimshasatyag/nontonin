import { create } from 'zustand'
import type { UserPaymentHistoryItem } from '@/features/payment/services/paymentService'
import type { PaymentRecord, PaymentSessionContext } from '@/types/payment'

const TICKET_STORAGE_KEY = 'nontonin:ticket-print:v1'

export interface TicketPrintData {
  bookingId: string
  bookingCode: string
  orderId: string
  movieTitle: string
  venueName: string
  studioName: string
  studioType: string
  dateLabel: string
  showtimeLabel: string
  seatCodes: string[]
  totalAmount: number
  paymentMethodLabel: string
  paidAt: string | null
  statusLabel: string
  isSamplePreview?: boolean
}

export const SAMPLE_TICKET_DATA: TicketPrintData = {
  bookingId: 'preview',
  bookingCode: 'NTN-2612-E6E7',
  orderId: 'NTN-PREVIEW-001',
  movieTitle: 'Judul Film Pilihan Anda',
  venueName: 'Nontonin Grand Indonesia, West Mall Lt. 8, Jakarta Pusat',
  studioName: 'Studio 01',
  studioType: 'IMAX Laser',
  dateLabel: '10 Des 2026',
  showtimeLabel: '19:30 WIB',
  seatCodes: ['E6', 'E7'],
  totalAmount: 154000,
  paymentMethodLabel: 'QRIS',
  paidAt: null,
  statusLabel: 'Pratinjau Cetak',
  isSamplePreview: true,
}

function readStoredTicket(): TicketPrintData | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(TICKET_STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as TicketPrintData
  } catch {
    return null
  }
}

function writeStoredTicket(ticket: TicketPrintData | null) {
  if (typeof window === 'undefined') return
  try {
    if (!ticket) {
      window.sessionStorage.removeItem(TICKET_STORAGE_KEY)
    } else {
      window.sessionStorage.setItem(TICKET_STORAGE_KEY, JSON.stringify(ticket))
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function buildTicketFromHistoryItem(
  item: UserPaymentHistoryItem,
): TicketPrintData {
  const showDate = item.start_time
    ? new Date(item.start_time)
    : item.paid_at
      ? new Date(item.paid_at)
      : new Date()
  const validDate = !Number.isNaN(showDate.getTime())

  const dateLabel = validDate
    ? new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(showDate)
    : 'Hari Ini'

  const showtimeLabel =
    item.start_time && validDate
      ? `${new Intl.DateTimeFormat('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        })
          .format(showDate)
          .replace('.', ':')} WIB`
      : '-'

  const rawStudio = item.studio_name?.trim() || 'Studio 01'
  const venueMatch = rawStudio.match(/\(([^)]+)\)/)
  const venueName = venueMatch ? venueMatch[1].trim() : 'Nontonin Cinema'
  const studioName = venueMatch
    ? rawStudio.replace(/\s*\([^)]+\)\s*/, '').trim() || rawStudio
    : rawStudio

  const statusMap: Record<string, string> = {
    SETTLED: 'Lunas',
    PENDING: 'Menunggu Pembayaran',
    EXPIRED: 'Kedaluwarsa',
    CANCELLED: 'Dibatalkan',
    FAILED: 'Gagal',
    REFUND_REQUIRED: 'Perlu Refund',
  }

  return {
    bookingId: item.booking_id,
    bookingCode:
      item.booking_code || item.booking_id.slice(0, 8).toUpperCase(),
    orderId: item.order_id,
    movieTitle: item.movie_title || 'Tiket Bioskop Nontonin',
    venueName,
    studioName,
    studioType: item.studio_type || 'REGULAR',
    dateLabel,
    showtimeLabel,
    seatCodes: item.seat_codes.length ? item.seat_codes : ['-'],
    totalAmount: item.total_amount,
    paymentMethodLabel:
      item.payment_method === 'QRIS' ? 'QRIS' : `VA ${item.channel_code}`,
    paidAt: item.paid_at,
    statusLabel: statusMap[item.status] ?? item.status,
    isSamplePreview: false,
  }
}

export function isTicketIncomplete(ticket: TicketPrintData | null): boolean {
  if (!ticket || ticket.isSamplePreview) return false
  return (
    ticket.movieTitle === 'Tiket Bioskop Nontonin' ||
    ticket.showtimeLabel === '-' ||
    ticket.seatCodes.length === 0 ||
    (ticket.seatCodes.length === 1 && ticket.seatCodes[0] === '-')
  )
}

export function buildTicketFromPayment(
  session: PaymentSessionContext | null,
  payment: PaymentRecord,
  historyItem?: UserPaymentHistoryItem | null,
): TicketPrintData {
  if (!session && historyItem) {
    return buildTicketFromHistoryItem(historyItem)
  }

  const paidDate = payment.paid_at ? new Date(payment.paid_at) : new Date()
  const dateLabel = Number.isNaN(paidDate.getTime())
    ? 'Hari Ini'
    : new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(paidDate)

  const bookingCode =
    session?.bookingCode ??
    historyItem?.booking_code ??
    payment.booking_id.slice(0, 8).toUpperCase()

  const fallbackFromHistory = historyItem
    ? buildTicketFromHistoryItem(historyItem)
    : null

  return {
    bookingId: payment.booking_id,
    bookingCode,
    orderId: payment.order_id,
    movieTitle:
      session?.movie?.title ??
      fallbackFromHistory?.movieTitle ??
      'Tiket Bioskop Nontonin',
    venueName:
      session?.showtime?.venueName ??
      fallbackFromHistory?.venueName ??
      'Nontonin Cinema',
    studioName:
      session?.showtime?.studioName ??
      fallbackFromHistory?.studioName ??
      'Studio 01',
    studioType:
      session?.showtime?.studioType ??
      fallbackFromHistory?.studioType ??
      'REGULAR',
    dateLabel: fallbackFromHistory?.dateLabel ?? dateLabel,
    showtimeLabel: session?.showtime?.timeLabel
      ? `${session.showtime.timeLabel} WIB`
      : (fallbackFromHistory?.showtimeLabel ?? '-'),
    seatCodes: session?.seatCodes.length
      ? session.seatCodes
      : (fallbackFromHistory?.seatCodes ?? ['-']),
    totalAmount: payment.total_amount,
    paymentMethodLabel:
      payment.payment_method === 'QRIS'
        ? 'QRIS'
        : `VA ${payment.va_bank_code ?? payment.channel_code}`,
    paidAt: payment.paid_at,
    statusLabel: 'Lunas',
    isSamplePreview: false,
  }
}

interface TicketStoreState {
  activeTicket: TicketPrintData | null
  setActiveTicket: (ticket: TicketPrintData) => void
  clearActiveTicket: () => void
}

export const useTicketStore = create<TicketStoreState>((set) => ({
  activeTicket: readStoredTicket(),
  setActiveTicket: (ticket) => {
    writeStoredTicket(ticket)
    set({ activeTicket: ticket })
  },
  clearActiveTicket: () => {
    writeStoredTicket(null)
    set({ activeTicket: null })
  },
}))
