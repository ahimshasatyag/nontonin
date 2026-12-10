import { getSupabaseClient, hasSupabaseCredentials } from '@/lib/supabase'
import type {
  PaymentChannelCode,
  PaymentChannelOption,
  PaymentMethod,
  PaymentRecord,
  PaymentSessionContext,
  PaymentStatus,
  VaBankCode,
} from '@/types/payment'

export const PAYMENT_CHANNELS: PaymentChannelOption[] = [
  {
    method: 'QRIS',
    channelCode: 'QRIS',
    label: 'QRIS (Semua E-Wallet & Mobile Banking)',
    subtitle: 'GoPay, OVO, DANA, ShopeePay, BCA Mobile, Livin, BRImo',
    adminFee: 1500,
    instructions: [
      'Buka aplikasi e-wallet atau mobile banking yang mendukung QRIS.',
      'Pilih menu Scan / Bayar QR lalu arahkan kamera ke kode QR di layar.',
      'Pastikan nominal pembayaran dan merchant NONTONIN CINEMA ID sudah sesuai.',
      'Selesaikan pembayaran dengan PIN. E-Ticket akan aktif otomatis setelah terkonfirmasi.',
    ],
  },
  {
    method: 'VIRTUAL_ACCOUNT',
    channelCode: 'BCA',
    label: 'BCA Virtual Account',
    subtitle: 'm-BCA, myBCA, KlikBCA, ATM BCA',
    adminFee: 4000,
    instructions: [
      'Buka aplikasi myBCA atau BCA mobile, pilih menu m-Transfer > BCA Virtual Account.',
      'Masukkan nomor Virtual Account yang tertera di layar lalu tekan OK.',
      'Periksa nama penerima NONTONIN CINEMA ID dan total tagihan.',
      'Masukkan PIN m-BCA untuk menyelesaikan pembayaran.',
    ],
  },
  {
    method: 'VIRTUAL_ACCOUNT',
    channelCode: 'MANDIRI',
    label: 'Mandiri Virtual Account',
    subtitle: 'Livin by Mandiri, ATM Mandiri',
    adminFee: 4000,
    instructions: [
      'Buka aplikasi Livin by Mandiri lalu pilih menu Bayar > Multipayment.',
      'Masukkan nomor Virtual Account / kode tagihan yang tertera.',
      'Verifikasi total tagihan dan konfirmasi dengan PIN Livin.',
    ],
  },
  {
    method: 'VIRTUAL_ACCOUNT',
    channelCode: 'BNI',
    label: 'BNI Virtual Account',
    subtitle: 'wondr by BNI, BNI Mobile Banking, ATM BNI',
    adminFee: 4000,
    instructions: [
      'Buka BNI Mobile Banking / wondr, pilih menu Transfer > Virtual Account Billing.',
      'Tempel nomor Virtual Account yang tertera pada kolom rekening tujuan.',
      'Konfirmasi nominal pembayaran dan masukkan password transaksi.',
    ],
  },
  {
    method: 'VIRTUAL_ACCOUNT',
    channelCode: 'BRI',
    label: 'BRI Virtual Account (BRIVA)',
    subtitle: 'BRImo, Internet Banking BRI, ATM BRI',
    adminFee: 4000,
    instructions: [
      'Masuk ke aplikasi BRImo dan pilih menu BRIVA > Pembayaran Baru.',
      'Masukkan nomor BRIVA yang tertera lalu klik Lanjutkan.',
      'Periksa detail tagihan dan masukkan PIN BRImo.',
    ],
  },
  {
    method: 'VIRTUAL_ACCOUNT',
    channelCode: 'PERMATA',
    label: 'Permata Virtual Account',
    subtitle: 'PermataMobile X, ATM Permata / Jaringan Prima',
    adminFee: 4000,
    instructions: [
      'Buka PermataMobile X, pilih Bayar Tagihan > Virtual Account.',
      'Masukkan nomor Virtual Account yang tertera di layar.',
      'Periksa detail tagihan lalu konfirmasi pembayaran.',
    ],
  },
]

export function getChannelMeta(
  channelCode: PaymentChannelCode,
): PaymentChannelOption {
  return (
    PAYMENT_CHANNELS.find((c) => c.channelCode === channelCode) ??
    PAYMENT_CHANNELS[0]
  )
}

export function isSupabasePaymentMode(): boolean {
  return hasSupabaseCredentials()
}

export async function getCurrentSupabaseUser(): Promise<{
  id: string
  email: string | null
} | null> {
  const supabase = getSupabaseClient()
  if (!supabase) return null
  const { data } = await supabase.auth.getUser()
  if (!data.user) return null
  return { id: data.user.id, email: data.user.email ?? null }
}

export async function signInSupabaseEmail(
  email: string,
  password: string,
): Promise<{ id: string; email: string | null }> {
  const supabase = getSupabaseClient()
  if (!supabase) {
    throw new Error('Kredensial Supabase belum terpasang di .env.local.')
  }
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  })
  if (error || !data.user) {
    throw new Error(error?.message || 'Gagal masuk ke akun Supabase.')
  }
  return { id: data.user.id, email: data.user.email ?? null }
}

export async function signUpSupabaseEmail(
  email: string,
  password: string,
): Promise<{ user: { id: string; email: string | null } | null; needsConfirmation: boolean }> {
  const supabase = getSupabaseClient()
  if (!supabase) {
    throw new Error('Kredensial Supabase belum terpasang di .env.local.')
  }
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
  })
  if (error) {
    throw new Error(error.message || 'Gagal mendaftarkan akun baru.')
  }
  return {
    user: data.session && data.user
      ? { id: data.user.id, email: data.user.email ?? null }
      : null,
    needsConfirmation: !data.session,
  }
}

export async function signOutSupabase(): Promise<void> {
  const supabase = getSupabaseClient()
  if (!supabase) return
  await supabase.auth.signOut()
}

function normalizePaymentRow(row: Record<string, unknown>): PaymentRecord {
  const amount = Number(row.amount ?? 0)
  const adminFee = Number(row.admin_fee ?? 0)
  const totalAmount =
    row.total_amount != null ? Number(row.total_amount) : amount + adminFee

  return {
    id: String(row.id),
    booking_id: String(row.booking_id),
    user_id: row.user_id ? String(row.user_id) : undefined,
    order_id: String(row.order_id),
    provider: String(row.provider ?? 'MIDTRANS'),
    gateway_transaction_id: row.gateway_transaction_id
      ? String(row.gateway_transaction_id)
      : null,
    payment_method: (row.payment_method === 'VIRTUAL_ACCOUNT'
      ? 'VIRTUAL_ACCOUNT'
      : 'QRIS') as PaymentMethod,
    channel_code: String(row.channel_code ?? 'QRIS') as PaymentChannelCode,
    amount,
    admin_fee: adminFee,
    total_amount: totalAmount,
    qr_string: row.qr_string ? String(row.qr_string) : null,
    qr_image_url: row.qr_image_url ? String(row.qr_image_url) : null,
    va_number: row.va_number ? String(row.va_number) : null,
    va_bank_code: row.va_bank_code ? (String(row.va_bank_code) as VaBankCode) : null,
    va_account_name: row.va_account_name ? String(row.va_account_name) : null,
    status: String(row.status ?? 'PENDING') as PaymentStatus,
    expires_at: String(row.expires_at),
    paid_at: row.paid_at ? String(row.paid_at) : null,
    created_at: row.created_at ? String(row.created_at) : undefined,
    updated_at: row.updated_at ? String(row.updated_at) : undefined,
  }
}

export interface UserPaymentHistoryItem {
  id: string
  booking_id: string
  booking_code: string | null
  order_id: string
  payment_method: PaymentMethod
  channel_code: PaymentChannelCode
  total_amount: number
  status: PaymentStatus
  created_at: string
  paid_at: string | null
  expires_at: string
  movie_title: string | null
  poster_path: string | null
  studio_name: string | null
  studio_type: string | null
  start_time: string | null
  seat_codes: string[]
}

function mapHistoryRow(row: Record<string, unknown>): UserPaymentHistoryItem {
  const amount = Number(row.amount ?? 0)
  const adminFee = Number(row.admin_fee ?? 0)
  const booking =
    row.bookings && typeof row.bookings === 'object'
      ? (row.bookings as Record<string, unknown>)
      : null
  const showtime =
    booking?.showtimes && typeof booking.showtimes === 'object'
      ? (booking.showtimes as Record<string, unknown>)
      : null
  const movie =
    showtime?.movies && typeof showtime.movies === 'object'
      ? (showtime.movies as Record<string, unknown>)
      : null
  const studio =
    showtime?.studios && typeof showtime.studios === 'object'
      ? (showtime.studios as Record<string, unknown>)
      : null
  const rawBookingSeats = Array.isArray(booking?.booking_seats)
    ? (booking.booking_seats as Array<Record<string, unknown>>)
    : []
  const seatCodes = rawBookingSeats
    .map((bs) => {
      const seat =
        bs.seats && typeof bs.seats === 'object'
          ? (bs.seats as Record<string, unknown>)
          : null
      if (!seat) return ''
      if (seat.seat_code) return String(seat.seat_code)
      if (seat.row_label && seat.seat_number != null) {
        return `${String(seat.row_label)}${String(seat.seat_number)}`
      }
      return ''
    })
    .filter(Boolean)

  return {
    id: String(row.id),
    booking_id: String(row.booking_id),
    booking_code: booking?.booking_code ? String(booking.booking_code) : null,
    order_id: String(row.order_id),
    payment_method: (row.payment_method === 'VIRTUAL_ACCOUNT'
      ? 'VIRTUAL_ACCOUNT'
      : 'QRIS') as PaymentMethod,
    channel_code: String(row.channel_code ?? 'QRIS') as PaymentChannelCode,
    total_amount:
      row.total_amount != null ? Number(row.total_amount) : amount + adminFee,
    status: String(row.status ?? 'PENDING') as PaymentStatus,
    created_at: String(row.created_at ?? ''),
    paid_at: row.paid_at ? String(row.paid_at) : null,
    expires_at: String(row.expires_at ?? ''),
    movie_title: movie?.title ? String(movie.title) : null,
    poster_path: movie?.poster_path ? String(movie.poster_path) : null,
    studio_name: studio?.name ? String(studio.name) : null,
    studio_type: studio?.studio_type ? String(studio.studio_type) : null,
    start_time: showtime?.start_time ? String(showtime.start_time) : null,
    seat_codes: seatCodes,
  }
}

/**
 * Mengambil riwayat pembayaran & detail tiket milik user yang sedang login dari Supabase (RLS).
 */
export async function fetchUserPaymentHistory(): Promise<UserPaymentHistoryItem[]> {
  const supabase = getSupabaseClient()
  if (!supabase) return []

  const { data: authData } = await supabase.auth.getUser()
  if (!authData.user) return []

  const joined = await supabase
    .from('payments')
    .select(
      'id, booking_id, order_id, payment_method, channel_code, amount, admin_fee, total_amount, status, created_at, paid_at, expires_at, bookings(booking_code, status, showtimes(start_time, movies(title, poster_path), studios(name, studio_type)), booking_seats(status, seats(seat_code, row_label, seat_number)))',
    )
    .eq('user_id', authData.user.id)
    .order('created_at', { ascending: false })
    .limit(20)

  if (!joined.error && joined.data) {
    return joined.data.map((row) => mapHistoryRow(row as Record<string, unknown>))
  }

  // Fallback jika relasi tabel belum diizinkan RLS
  const plain = await supabase
    .from('payments')
    .select(
      'id, booking_id, order_id, payment_method, channel_code, amount, admin_fee, total_amount, status, created_at, paid_at, expires_at',
    )
    .eq('user_id', authData.user.id)
    .order('created_at', { ascending: false })
    .limit(20)

  if (plain.error) {
    throw new Error(plain.error.message || 'Gagal memuat riwayat transaksi.')
  }

  return (plain.data ?? []).map((row) =>
    mapHistoryRow(row as Record<string, unknown>),
  )
}

/**
 * Mengambil detail tiket lengkap (film, studio, jam tayang, kursi, kode booking) dari Supabase berdasarkan booking_id.
 */
export async function fetchTicketDetailByBookingId(
  bookingId: string,
): Promise<UserPaymentHistoryItem | null> {
  const supabase = getSupabaseClient()
  if (!supabase || !bookingId) return null

  const { data: authData } = await supabase.auth.getUser()
  if (!authData.user) return null

  const joined = await supabase
    .from('payments')
    .select(
      'id, booking_id, order_id, payment_method, channel_code, amount, admin_fee, total_amount, status, created_at, paid_at, expires_at, bookings(booking_code, status, showtimes(start_time, movies(title, poster_path), studios(name, studio_type)), booking_seats(status, seats(seat_code, row_label, seat_number)))',
    )
    .eq('booking_id', bookingId)
    .eq('user_id', authData.user.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (!joined.error && joined.data) {
    return mapHistoryRow(joined.data as Record<string, unknown>)
  }

  const plain = await supabase
    .from('payments')
    .select(
      'id, booking_id, order_id, payment_method, channel_code, amount, admin_fee, total_amount, status, created_at, paid_at, expires_at',
    )
    .eq('booking_id', bookingId)
    .eq('user_id', authData.user.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (plain.error || !plain.data) return null
  return mapHistoryRow(plain.data as Record<string, unknown>)
}

export interface OccupiedSeatsResult {
  bookedSeatCodes: string[]
  lockedSeatCodes: string[]
}

/**
 * Mengambil status kursi nyata dari database Supabase (BOOKED = sudah lunas/dibeli,
 * LOCKED = sedang menunggu pembayaran aktif) lewat Edge Function `get-occupied-seats`,
 * agar berlaku lintas akun tanpa bergantung pada data simulasi acak.
 */
export async function fetchOccupiedSeatsForShowtime(params: {
  tmdbMovieId?: number
  movieTitle?: string
  studioName: string
  studioType: string
}): Promise<OccupiedSeatsResult> {
  const supabase = getSupabaseClient()
  if (!supabase) {
    return { bookedSeatCodes: [], lockedSeatCodes: [] }
  }

  try {
    const { data, error } = await supabase.functions.invoke<{
      bookedSeatCodes?: string[]
      lockedSeatCodes?: string[]
    }>('get-occupied-seats', {
      body: {
        tmdb_movie_id: params.tmdbMovieId,
        movie_title: params.movieTitle,
        studio_name: params.studioName,
        studio_type: params.studioType,
      },
    })

    if (!error && data) {
      return {
        bookedSeatCodes: Array.isArray(data.bookedSeatCodes)
          ? data.bookedSeatCodes.map((c) => String(c).trim().toUpperCase()).filter(Boolean)
          : [],
        lockedSeatCodes: Array.isArray(data.lockedSeatCodes)
          ? data.lockedSeatCodes.map((c) => String(c).trim().toUpperCase()).filter(Boolean)
          : [],
      }
    }
  } catch {
    // Fallback ke riwayat pembayaran milik user aktif
  }

  // Fallback jika Edge Function sementara tidak terjangkau: baca dari payments SETTLED milik user
  try {
    const history = await fetchUserPaymentHistory()
    const booked = new Set<string>()
    const locked = new Set<string>()
    const nowMs = Date.now()
    const normTitle = params.movieTitle?.trim().toLowerCase()
    const normStudioName = params.studioName.trim().toLowerCase()
    const normStudioType = params.studioType.trim().toUpperCase()

    for (const item of history) {
      if (
        normTitle &&
        item.movie_title &&
        item.movie_title.trim().toLowerCase() !== normTitle
      ) {
        continue
      }
      if (
        item.studio_name &&
        item.studio_name.trim().toLowerCase() !== normStudioName
      ) {
        continue
      }
      if (
        item.studio_type &&
        item.studio_type.trim().toUpperCase() !== normStudioType
      ) {
        continue
      }

      if (item.status === 'SETTLED') {
        for (const code of item.seat_codes) {
          if (code) booked.add(code.trim().toUpperCase())
        }
      } else if (
        item.status === 'PENDING' &&
        Date.parse(item.expires_at) > nowMs
      ) {
        for (const code of item.seat_codes) {
          const upper = code.trim().toUpperCase()
          if (upper && !booked.has(upper)) locked.add(upper)
        }
      }
    }

    return {
      bookedSeatCodes: Array.from(booked),
      lockedSeatCodes: Array.from(locked),
    }
  } catch {
    return { bookedSeatCodes: [], lockedSeatCodes: [] }
  }
}

/**
 * Mengambil pembayaran aktif (PENDING / SETTLED) milik user untuk booking_id dari tabel public.payments.
 */
export async function fetchActivePaymentFromSupabase(
  bookingId: string,
): Promise<PaymentRecord | null> {
  const supabase = getSupabaseClient()
  if (!supabase) return null

  const { data: authData } = await supabase.auth.getUser()
  if (!authData.user) return null

  const { data, error } = await supabase
    .from('payments')
    .select(
      'id, booking_id, user_id, order_id, provider, gateway_transaction_id, payment_method, channel_code, amount, admin_fee, total_amount, qr_string, qr_image_url, va_number, va_bank_code, va_account_name, status, expires_at, paid_at, created_at, updated_at',
    )
    .eq('booking_id', bookingId)
    .eq('user_id', authData.user.id)
    .in('status', ['PENDING', 'SETTLED', 'REFUND_REQUIRED'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error || !data) return null
  return normalizePaymentRow(data as Record<string, unknown>)
}

function buildBookingProvisionPayload(session: PaymentSessionContext) {
  const basePrice = session.showtime?.basePrice ?? session.studio?.basePrice ?? 55000
  const studio = session.studio
  const seats =
    session.seatDetails && session.seatDetails.length > 0
      ? session.seatDetails.map((s) => ({
        row_label: s.rowLabel,
        seat_number: s.seatNumber,
        grid_row: s.gridRow,
        grid_col: s.gridCol,
        pos_x: s.posX,
        pos_y: s.posY,
        pos_z: s.posZ,
        rot_y: s.rotY,
        seat_type: s.seatType,
        price_modifier: s.priceModifier,
        seat_price: basePrice + s.priceModifier,
      }))
      : session.seatCodes.map((code, idx) => ({
        row_label: code.replace(/\d+/g, '') || 'E',
        seat_number: Number(code.replace(/\D+/g, '')) || idx + 1,
        grid_row: idx + 1,
        grid_col: idx + 1,
        pos_x: 0,
        pos_y: 1,
        pos_z: 8,
        rot_y: 0,
        seat_type: 'REGULAR',
        price_modifier: 0,
        seat_price: basePrice,
      }))

  return {
    booking_code: session.bookingCode,
    subtotal_amount: session.subtotalAmount,
    expires_at: session.expiresAt,
    movie: {
      tmdb_id: session.movie?.id ?? 1,
      title: session.movie?.title ?? 'Nontonin Movie',
      poster_path: session.movie?.poster_path ?? null,
      backdrop_path: session.movie?.backdrop_path ?? null,
    },
    studio: {
      name:
        studio?.name ??
        session.showtime?.studioName ??
        'Studio 01 (Nontonin)',
      studio_type:
        studio?.studioType ?? session.showtime?.studioType ?? 'REGULAR',
      screen_width: studio?.screenWidth ?? 12,
      screen_height: studio?.screenHeight ?? 5.5,
      screen_pos_x: studio?.screenPosX ?? 0,
      screen_pos_y: studio?.screenPosY ?? 3.8,
      screen_pos_z: studio?.screenPosZ ?? 0,
      default_eye_offset_y: studio?.defaultEyeOffsetY ?? 1.15,
      default_fov: studio?.defaultFov ?? 55,
    },
    showtime: {
      base_price: basePrice,
      time_label: session.showtime?.timeLabel ?? '19:30',
    },
    seats,
  }
}

/**
 * Step 1 -> Step 2:
 * Jika Supabase aktif -> wajib login Supabase Auth lalu panggil Edge Function `create-payment`
 * (yang membuat booking/seat lock di DB, menagih Midtrans Sandbox, dan memanggil RPC `create_payment_instruction`).
 * Jika berjalan lokal tanpa kredensial Supabase -> buat instruksi simulasi lokal.
 */
export async function requestPaymentInstruction(params: {
  session: PaymentSessionContext
  paymentMethod: PaymentMethod
  channelCode: PaymentChannelCode
}): Promise<{ payment: PaymentRecord; mode: 'SUPABASE' | 'LOCAL_SIMULATION' }> {
  const { session, paymentMethod, channelCode } = params
  const supabase = getSupabaseClient()

  if (supabase) {
    const { data: authData } = await supabase.auth.getUser()
    if (!authData.user) {
      throw new Error(
        'Silakan masuk terlebih dahulu ke akun Supabase untuk membuat pembayaran Midtrans Sandbox.',
      )
    }

    const { data, error } = await supabase.functions.invoke<{
      payment?: Record<string, unknown>
      error?: string
    }>('create-payment', {
      body: {
        booking_id: session.bookingId,
        payment_method: paymentMethod,
        channel_code: channelCode,
        booking_payload: buildBookingProvisionPayload(session),
      },
    })

    if (error) {
      let detail = error.message
      try {
        const ctx = (error as { context?: Response }).context
        if (ctx) {
          const parsed = (await ctx.json()) as { error?: string }
          if (parsed?.error) detail = parsed.error
        }
      } catch {
        // Keep default error message
      }
      throw new Error(detail || 'Gagal menghubungi Edge Function create-payment.')
    }
    if (data?.error || !data?.payment) {
      throw new Error(
        data?.error || 'Respons instruksi pembayaran dari server tidak valid.',
      )
    }

    return {
      payment: normalizePaymentRow(data.payment),
      mode: 'SUPABASE',
    }
  }

  // Fallback simulasi lokal (saat VITE_SUPABASE_URL/PUBLISHABLE_KEY belum tersedia)
  const meta = getChannelMeta(channelCode)
  const totalAmount = session.subtotalAmount + meta.adminFee
  const nowSuffix = String(Date.now()).slice(-6)
  const orderId = `NTN-${session.bookingCode.replace(/[^A-Z0-9]/gi, '').slice(0, 8).toUpperCase()}-${nowSuffix}`

  const vaPrefixes: Record<VaBankCode, string> = {
    BCA: '3901',
    BNI: '8808',
    BRI: '2621',
    MANDIRI: '70012',
    PERMATA: '8565',
  }

  const isQris = paymentMethod === 'QRIS'
  const bankCode = isQris ? null : (channelCode as VaBankCode)
  const vaNumber = bankCode
    ? `${vaPrefixes[bankCode]}${String(Date.now()).slice(-10)}`
    : null
  const qrString = isQris
    ? `00020101021226610014ID.NONTONIN.WWW01189360091430000123450215${orderId}5204783253033605406${Math.round(totalAmount)}5802ID5912NONTONIN ID6007JAKARTA6304A1B2`
    : null

  const simulatedPayment: PaymentRecord = {
    id: `local-pay-${Date.now()}`,
    booking_id: session.bookingId,
    order_id: orderId,
    provider: 'MIDTRANS_SIMULATION',
    gateway_transaction_id: `SIM-${nowSuffix}`,
    payment_method: paymentMethod,
    channel_code: channelCode,
    amount: session.subtotalAmount,
    admin_fee: meta.adminFee,
    total_amount: totalAmount,
    qr_string: qrString,
    qr_image_url: null,
    va_number: vaNumber,
    va_bank_code: bankCode,
    va_account_name: bankCode ? 'NONTONIN CINEMA ID' : null,
    status: 'PENDING',
    expires_at: session.expiresAt,
    paid_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }

  return {
    payment: simulatedPayment,
    mode: 'LOCAL_SIMULATION',
  }
}

/**
 * Sinkronisasi status pembayaran aktif dari Midtrans lewat Edge Function `check-payment-status`
 * (fallback otomatis bila callback webhook Midtrans Sandbox tertunda).
 */
export async function syncPaymentStatusFromGateway(params: {
  bookingId: string
  orderId?: string
}): Promise<PaymentRecord | null> {
  const supabase = getSupabaseClient()
  if (!supabase) return null

  const { data: authData } = await supabase.auth.getUser()
  if (!authData.user) return null

  const { data, error } = await supabase.functions.invoke<{
    payment?: Record<string, unknown>
    error?: string
  }>('check-payment-status', {
    body: {
      booking_id: params.bookingId,
      order_id: params.orderId,
    },
  })

  if (error || !data?.payment) return null
  return normalizePaymentRow(data.payment)
}

/**
 * Subscribe ke Supabase Realtime (tabel `public.payments` & `public.booking_seats`)
 * sehingga saat webhook menjalankan `settle_payment_from_webhook`, UI langsung berubah ke E-Ticket Aktif.
 */
export function subscribeToPaymentRealtime(
  bookingId: string,
  callbacks: {
    onPaymentChange: (payment: PaymentRecord) => void
    onSeatsBooked?: () => void
    onStatusChange?: (connected: boolean) => void
  },
): () => void {
  const supabase = getSupabaseClient()
  if (!supabase) {
    callbacks.onStatusChange?.(false)
    return () => { }
  }

  const channel = supabase
    .channel(`payment-booking-${bookingId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'payments',
        filter: `booking_id=eq.${bookingId}`,
      },
      (payload) => {
        if (payload.new && typeof payload.new === 'object') {
          const updated = normalizePaymentRow(
            payload.new as Record<string, unknown>,
          )
          callbacks.onPaymentChange(updated)
          if (updated.status === 'SETTLED') {
            callbacks.onSeatsBooked?.()
          }
        }
      },
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'booking_seats',
        filter: `booking_id=eq.${bookingId}`,
      },
      (payload) => {
        const nextRow = payload.new as { status?: string } | null
        if (nextRow?.status === 'BOOKED') {
          callbacks.onSeatsBooked?.()
        }
      },
    )
    .subscribe((status) => {
      callbacks.onStatusChange?.(status === 'SUBSCRIBED')
    })

  return () => {
    void supabase.removeChannel(channel)
  }
}
