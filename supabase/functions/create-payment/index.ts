// Supabase Edge Function: create-payment
// Alur Step 2 -> 3 -> 4:
// Verifikasi sesi user -> Pastikan booking & seat lock ada di Supabase -> Charge Midtrans Core API (QRIS/VA) -> Simpan via RPC create_payment_instruction (service_role)
import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const ADMIN_FEES: Record<string, number> = {
  QRIS: 1500,
  VIRTUAL_ACCOUNT: 4000,
}

const VALID_VA_BANKS = new Set(['BCA', 'BNI', 'BRI', 'MANDIRI', 'PERMATA'])

interface ProvisionSeatPayload {
  row_label: string
  seat_number: number
  grid_row: number
  grid_col: number
  pos_x: number
  pos_y: number
  pos_z: number
  rot_y: number
  seat_type: string
  price_modifier: number
  seat_price: number
}

interface ProvisionBookingPayload {
  booking_code: string
  subtotal_amount: number
  expires_at: string
  movie: {
    tmdb_id: number
    title: string
    poster_path?: string | null
    backdrop_path?: string | null
  }
  studio: {
    name: string
    studio_type: string
    screen_width: number
    screen_height: number
    screen_pos_x: number
    screen_pos_y: number
    screen_pos_z: number
    default_eye_offset_y: number
    default_fov: number
  }
  showtime: {
    base_price: number
    time_label: string
  }
  seats: ProvisionSeatPayload[]
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  })
}

async function ensureBookingExists(
  adminClient: SupabaseClient,
  bookingId: string,
  userId: string,
  payload: ProvisionBookingPayload,
) {
  // 1. Find or insert movie
  let movieId: string | null = null
  const { data: existingMovie } = await adminClient
    .from('movies')
    .select('id')
    .eq('tmdb_id', payload.movie.tmdb_id)
    .limit(1)
    .maybeSingle()

  if (existingMovie?.id) {
    movieId = String(existingMovie.id)
  } else {
    const { data: insertedMovie, error: movieErr } = await adminClient
      .from('movies')
      .insert({
        tmdb_id: payload.movie.tmdb_id,
        title: payload.movie.title,
        poster_path: payload.movie.poster_path ?? null,
        backdrop_path: payload.movie.backdrop_path ?? null,
        duration_min: 120,
      })
      .select('id')
      .single()
    if (movieErr || !insertedMovie) {
      throw new Error(`Gagal menyimpan movie: ${movieErr?.message ?? 'unknown'}`)
    }
    movieId = String(insertedMovie.id)
  }

  // 2. Find or insert studio
  let studioId: string | null = null
  const { data: existingStudio } = await adminClient
    .from('studios')
    .select('id')
    .eq('name', payload.studio.name)
    .eq('studio_type', payload.studio.studio_type)
    .limit(1)
    .maybeSingle()

  if (existingStudio?.id) {
    studioId = String(existingStudio.id)
  } else {
    const { data: insertedStudio, error: studioErr } = await adminClient
      .from('studios')
      .insert({
        name: payload.studio.name,
        studio_type: payload.studio.studio_type,
        screen_width: payload.studio.screen_width,
        screen_height: payload.studio.screen_height,
        screen_pos_x: payload.studio.screen_pos_x,
        screen_pos_y: payload.studio.screen_pos_y,
        screen_pos_z: payload.studio.screen_pos_z,
        default_eye_offset_y: payload.studio.default_eye_offset_y,
        default_fov: payload.studio.default_fov,
      })
      .select('id')
      .single()
    if (studioErr || !insertedStudio) {
      throw new Error(
        `Gagal menyimpan studio: ${studioErr?.message ?? 'unknown'}`,
      )
    }
    studioId = String(insertedStudio.id)
  }

  // 3. Find or insert each selected seat
  const seatRecords: Array<{ seatId: string; seatPrice: number }> = []
  for (const s of payload.seats) {
    const { data: existingSeat } = await adminClient
      .from('seats')
      .select('id')
      .eq('studio_id', studioId)
      .eq('row_label', s.row_label)
      .eq('seat_number', s.seat_number)
      .limit(1)
      .maybeSingle()

    if (existingSeat?.id) {
      seatRecords.push({ seatId: String(existingSeat.id), seatPrice: s.seat_price })
    } else {
      const { data: insertedSeat, error: seatErr } = await adminClient
        .from('seats')
        .insert({
          studio_id: studioId,
          row_label: s.row_label,
          seat_number: s.seat_number,
          grid_row: s.grid_row,
          grid_col: s.grid_col,
          pos_x: s.pos_x,
          pos_y: s.pos_y,
          pos_z: s.pos_z,
          rot_y: s.rot_y,
          seat_type: s.seat_type,
          price_modifier: s.price_modifier,
          is_usable: true,
        })
        .select('id')
        .single()
      if (seatErr || !insertedSeat) {
        throw new Error(`Gagal menyimpan seat: ${seatErr?.message ?? 'unknown'}`)
      }
      seatRecords.push({
        seatId: String(insertedSeat.id),
        seatPrice: s.seat_price,
      })
    }
  }

  // 4. Create showtime
  const startDate = new Date(Date.now() + 2 * 60 * 60 * 1000)
  const endDate = new Date(startDate.getTime() + 120 * 60 * 1000)
  const { data: insertedShowtime, error: showtimeErr } = await adminClient
    .from('showtimes')
    .insert({
      studio_id: studioId,
      movie_id: movieId,
      start_time: startDate.toISOString(),
      end_time: endDate.toISOString(),
      base_price: payload.showtime.base_price,
      status: 'OPEN',
    })
    .select('id')
    .single()

  if (showtimeErr || !insertedShowtime) {
    throw new Error(
      `Gagal menyimpan showtime: ${showtimeErr?.message ?? 'unknown'}`,
    )
  }
  const showtimeId = String(insertedShowtime.id)

  // 5. Insert booking (PENDING) with 10-minute lock window
  const nowMs = Date.now()
  const requestedExpiryMs = new Date(payload.expires_at).getTime()
  const effectiveExpiryIso = new Date(
    Number.isFinite(requestedExpiryMs) && requestedExpiryMs > nowMs + 60_000
      ? requestedExpiryMs
      : nowMs + 10 * 60 * 1000,
  ).toISOString()

  const { data: booking, error: bookingErr } = await adminClient
    .from('bookings')
    .insert({
      id: bookingId,
      booking_code: payload.booking_code,
      user_id: userId,
      showtime_id: showtimeId,
      total_amount: payload.subtotal_amount,
      status: 'PENDING',
      expires_at: effectiveExpiryIso,
    })
    .select('id, user_id, total_amount, status, expires_at')
    .single()

  if (bookingErr || !booking) {
    throw new Error(
      `Gagal menyimpan booking: ${bookingErr?.message ?? 'unknown'}`,
    )
  }

  // 6. Insert booking_seats (LOCKED until effectiveExpiryIso)
  const { error: bsErr } = await adminClient.from('booking_seats').insert(
    seatRecords.map((item) => ({
      booking_id: bookingId,
      showtime_id: showtimeId,
      seat_id: item.seatId,
      seat_price: item.seatPrice,
      status: 'LOCKED',
      locked_until: effectiveExpiryIso,
    })),
  )

  if (bsErr) {
    throw new Error(`Gagal mengunci booking_seats: ${bsErr.message}`)
  }

  return booking
}

async function chargeMidtrans(params: {
  orderId: string
  grossAmount: number
  paymentMethod: 'QRIS' | 'VIRTUAL_ACCOUNT'
  channelCode: string
  serverKey: string
  isProduction: boolean
  notificationUrl?: string
}) {
  const endpoint = params.isProduction
    ? 'https://api.midtrans.com/v2/charge'
    : 'https://api.sandbox.midtrans.com/v2/charge'

  const authHeader = `Basic ${btoa(`${params.serverKey}:`)}`
  let payload: Record<string, unknown>

  if (params.paymentMethod === 'QRIS') {
    payload = {
      payment_type: 'qris',
      transaction_details: {
        order_id: params.orderId,
        gross_amount: Math.round(params.grossAmount),
      },
      qris: { acquirer: 'gopay' },
    }
  } else if (params.channelCode === 'MANDIRI') {
    payload = {
      payment_type: 'echannel',
      transaction_details: {
        order_id: params.orderId,
        gross_amount: Math.round(params.grossAmount),
      },
      echannel: {
        bill_info1: 'Tiket Bioskop Nontonin',
        bill_info2: params.orderId,
      },
    }
  } else if (params.channelCode === 'PERMATA') {
    payload = {
      payment_type: 'permata',
      transaction_details: {
        order_id: params.orderId,
        gross_amount: Math.round(params.grossAmount),
      },
    }
  } else {
    payload = {
      payment_type: 'bank_transfer',
      transaction_details: {
        order_id: params.orderId,
        gross_amount: Math.round(params.grossAmount),
      },
      bank_transfer: {
        bank: params.channelCode.toLowerCase(),
      },
    }
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    Authorization: authHeader,
  }
  if (params.notificationUrl) {
    headers['X-Override-Notification'] = params.notificationUrl
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  })

  const raw = (await res.json()) as Record<string, unknown>
  const midtransStatusCode = String(raw.status_code ?? '')
  if (
    !res.ok ||
    (midtransStatusCode &&
      midtransStatusCode !== '200' &&
      midtransStatusCode !== '201')
  ) {
    throw new Error(
      String(
        raw.status_message ||
          `Midtrans charge gagal (HTTP ${res.status}, code ${midtransStatusCode || 'unknown'})`,
      ),
    )
  }

  const actions = Array.isArray(raw.actions)
    ? (raw.actions as Array<{ name?: string; url?: string }>)
    : []
  const qrImageUrl =
    actions.find((a) => a.name === 'generate-qr-code')?.url ?? null
  const qrString = typeof raw.qr_string === 'string' ? raw.qr_string : null

  const vaNumbers = Array.isArray(raw.va_numbers)
    ? (raw.va_numbers as Array<{ va_number?: string; bank?: string }>)
    : []
  const vaNumber =
    vaNumbers[0]?.va_number ??
    (typeof raw.permata_va_number === 'string'
      ? raw.permata_va_number
      : null) ??
    (typeof raw.bill_key === 'string'
      ? `${String(raw.biller_code ?? '')}${raw.bill_key}`
      : null)

  return {
    gatewayTxId:
      typeof raw.transaction_id === 'string' ? raw.transaction_id : null,
    qrString,
    qrImageUrl,
    vaNumber,
    raw,
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS })
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405)
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    const midtransServerKey = (Deno.env.get('MIDTRANS_SERVER_KEY') || '').trim()
    const isProduction =
      !midtransServerKey.startsWith('SB-') &&
      Deno.env.get('MIDTRANS_IS_PRODUCTION') === 'true'

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return jsonResponse({ error: 'Supabase env belum lengkap' }, 500)
    }

    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return jsonResponse({ error: 'Missing Authorization header' }, 401)
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser()

    if (authError || !user) {
      return jsonResponse({ error: 'Sesi login tidak valid' }, 401)
    }

    const body = (await req.json()) as {
      booking_id?: string
      payment_method?: 'QRIS' | 'VIRTUAL_ACCOUNT'
      channel_code?: string
      booking_payload?: ProvisionBookingPayload
    }

    const bookingId = body.booking_id?.trim()
    const paymentMethod = body.payment_method
    const channelCode = body.channel_code?.trim().toUpperCase()

    if (!bookingId || !paymentMethod || !channelCode) {
      return jsonResponse(
        { error: 'booking_id, payment_method, dan channel_code wajib diisi' },
        400,
      )
    }

    if (paymentMethod === 'QRIS' && channelCode !== 'QRIS') {
      return jsonResponse({ error: 'channel_code QRIS tidak valid' }, 400)
    }
    if (
      paymentMethod === 'VIRTUAL_ACCOUNT' &&
      !VALID_VA_BANKS.has(channelCode)
    ) {
      return jsonResponse({ error: 'Bank Virtual Account tidak didukung' }, 400)
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey)
    let { data: booking } = await adminClient
      .from('bookings')
      .select('id, user_id, total_amount, status, expires_at')
      .eq('id', bookingId)
      .maybeSingle()

    if (!booking && body.booking_payload) {
      booking = await ensureBookingExists(
        adminClient,
        bookingId,
        user.id,
        body.booking_payload,
      )
    }

    if (!booking) {
      return jsonResponse({ error: 'Booking tidak ditemukan' }, 404)
    }
    if (booking.user_id !== user.id) {
      return jsonResponse({ error: 'Tidak berhak mengakses booking ini' }, 403)
    }
    if (
      booking.status !== 'PENDING' ||
      new Date(booking.expires_at).getTime() <= Date.now()
    ) {
      return jsonResponse(
        { error: 'Booking sudah kedaluwarsa atau tidak lagi PENDING' },
        409,
      )
    }

    const adminFee = ADMIN_FEES[paymentMethod] ?? 0
    const grossAmount = Number(booking.total_amount) + adminFee
    const orderId = `NTN-${bookingId.slice(0, 8).toUpperCase()}-${Date.now()}`
    const expiresAt = booking.expires_at

    let gatewayTxId: string | null = null
    let qrString: string | null = null
    let qrImageUrl: string | null = null
    let vaNumber: string | null = null
    let rawResponse: Record<string, unknown> | null = null

    if (midtransServerKey) {
      const charged = await chargeMidtrans({
        orderId,
        grossAmount,
        paymentMethod,
        channelCode,
        serverKey: midtransServerKey,
        isProduction,
        notificationUrl: `${supabaseUrl}/functions/v1/payment-webhook`,
      })
      gatewayTxId = charged.gatewayTxId
      qrString = charged.qrString
      qrImageUrl = charged.qrImageUrl
      vaNumber = charged.vaNumber
      rawResponse = charged.raw
    } else {
      gatewayTxId = `SANDBOX-${crypto.randomUUID().slice(0, 12)}`
      if (paymentMethod === 'QRIS') {
        qrString = `00020101021226610014ID.NONTONIN.WWW01189360091430000123450215${orderId}5204783253033605406${Math.round(grossAmount)}5802ID5912NONTONIN ID6007JAKARTA6304ABCD`
      } else {
        const bankPrefix: Record<string, string> = {
          BCA: '3901',
          BNI: '8808',
          BRI: '2621',
          MANDIRI: '70012',
          PERMATA: '8565',
        }
        const suffix = String(Date.now()).slice(-10)
        vaNumber = `${bankPrefix[channelCode] ?? '8800'}${suffix}`
      }
      rawResponse = { mode: 'SANDBOX_FALLBACK', order_id: orderId }
    }

    const { data: payment, error: rpcErr } = await adminClient.rpc(
      'create_payment_instruction',
      {
        p_booking_id: bookingId,
        p_user_id: user.id,
        p_order_id: orderId,
        p_provider: midtransServerKey ? 'MIDTRANS' : 'SANDBOX',
        p_payment_method: paymentMethod,
        p_channel_code: channelCode,
        p_admin_fee: adminFee,
        p_expires_at: expiresAt,
        p_gateway_tx_id: gatewayTxId,
        p_qr_string: paymentMethod === 'QRIS' ? qrString : null,
        p_qr_image_url: paymentMethod === 'QRIS' ? qrImageUrl : null,
        p_va_number: paymentMethod === 'VIRTUAL_ACCOUNT' ? vaNumber : null,
        p_va_bank_code:
          paymentMethod === 'VIRTUAL_ACCOUNT' ? channelCode : null,
        p_va_account_name:
          paymentMethod === 'VIRTUAL_ACCOUNT' ? 'NONTONIN CINEMA ID' : null,
        p_raw_response: rawResponse,
      },
    )

    if (rpcErr) {
      return jsonResponse({ error: rpcErr.message }, 400)
    }

    return jsonResponse({ payment }, 200)
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      500,
    )
  }
})
