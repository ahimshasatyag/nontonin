import type { SeatItem, ShowtimeItem, StudioConfig } from '@/types/cinema'
import type { TmdbMovieSummary } from '@/types/tmdb'

export type PaymentMethod = 'QRIS' | 'VIRTUAL_ACCOUNT'

export type VaBankCode = 'BCA' | 'BNI' | 'BRI' | 'MANDIRI' | 'PERMATA'

export type PaymentChannelCode = 'QRIS' | VaBankCode

export type PaymentStatus =
  | 'PENDING'
  | 'SETTLED'
  | 'EXPIRED'
  | 'FAILED'
  | 'CANCELLED'
  | 'REFUND_REQUIRED'

export type BookingStatus =
  | 'PENDING'
  | 'PAID'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'REFUND_REQUIRED'

export interface PaymentRecord {
  id: string
  booking_id: string
  user_id?: string
  order_id: string
  provider: string
  gateway_transaction_id: string | null
  payment_method: PaymentMethod
  channel_code: PaymentChannelCode
  amount: number
  admin_fee: number
  total_amount: number
  qr_string: string | null
  qr_image_url: string | null
  va_number: string | null
  va_bank_code: VaBankCode | null
  va_account_name: string | null
  status: PaymentStatus
  expires_at: string
  paid_at: string | null
  created_at?: string
  updated_at?: string
}

export interface PaymentSessionContext {
  bookingId: string
  bookingCode: string
  movie: TmdbMovieSummary | null
  showtime: ShowtimeItem | null
  studio?: StudioConfig | null
  seatIds: number[]
  seatCodes: string[]
  seatDetails?: SeatItem[]
  subtotalAmount: number
  expiresAt: string
}

export interface PaymentChannelOption {
  method: PaymentMethod
  channelCode: PaymentChannelCode
  label: string
  subtitle: string
  adminFee: number
  instructions: string[]
}
