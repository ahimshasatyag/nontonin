// Supabase Edge Function: get-occupied-seats
// Mengembalikan daftar seat_code yang benar-benar berstatus BOOKED (lunas) atau LOCKED (menunggu bayar aktif)
// di database Supabase untuk kombinasi film + studio tertentu, tanpa membocorkan PII user lain.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS })
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405)
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ error: 'Supabase env tidak lengkap.' }, 500)
    }

    const body = (await req.json().catch(() => ({}))) as {
      tmdb_movie_id?: number
      movie_title?: string
      studio_name?: string
      studio_type?: string
    }

    const tmdbMovieId =
      typeof body.tmdb_movie_id === 'number' && Number.isFinite(body.tmdb_movie_id)
        ? body.tmdb_movie_id
        : null
    const movieTitle = body.movie_title?.trim() || null
    const studioName = body.studio_name?.trim() || null
    const studioType = body.studio_type?.trim().toUpperCase() || null

    if ((!tmdbMovieId && !movieTitle) || !studioName || !studioType) {
      return jsonResponse({ bookedSeatCodes: [], lockedSeatCodes: [] })
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    })

    // 1. Cari movie di Supabase
    let movieIds: string[] = []
    if (tmdbMovieId !== null) {
      const { data: moviesByTmdb } = await adminClient
        .from('movies')
        .select('id')
        .eq('tmdb_id', tmdbMovieId)
      movieIds = (moviesByTmdb ?? []).map((m) => String(m.id))
    }
    if (movieIds.length === 0 && movieTitle) {
      const { data: moviesByTitle } = await adminClient
        .from('movies')
        .select('id')
        .ilike('title', movieTitle)
      movieIds = (moviesByTitle ?? []).map((m) => String(m.id))
    }

    if (movieIds.length === 0) {
      return jsonResponse({ bookedSeatCodes: [], lockedSeatCodes: [] })
    }

    // 2. Cari studio di Supabase
    const { data: studios } = await adminClient
      .from('studios')
      .select('id')
      .eq('name', studioName)
      .eq('studio_type', studioType)

    const studioIds = (studios ?? []).map((s) => String(s.id))
    if (studioIds.length === 0) {
      return jsonResponse({ bookedSeatCodes: [], lockedSeatCodes: [] })
    }

    // 3. Cari semua showtime untuk film + studio ini
    const { data: showtimes } = await adminClient
      .from('showtimes')
      .select('id')
      .in('movie_id', movieIds)
      .in('studio_id', studioIds)

    const showtimeIds = (showtimes ?? []).map((st) => String(st.id))
    if (showtimeIds.length === 0) {
      return jsonResponse({ bookedSeatCodes: [], lockedSeatCodes: [] })
    }

    // 4. Ambil booking_seats yang BOOKED (lunas) atau LOCKED (masih aktif belum expired)
    const { data: rows, error } = await adminClient
      .from('booking_seats')
      .select('status, locked_until, seats(seat_code), bookings(status, expires_at)')
      .in('showtime_id', showtimeIds)
      .in('status', ['BOOKED', 'LOCKED'])

    if (error || !Array.isArray(rows)) {
      return jsonResponse({ bookedSeatCodes: [], lockedSeatCodes: [] })
    }

    const nowMs = Date.now()
    const bookedSet = new Set<string>()
    const lockedSet = new Set<string>()

    for (const raw of rows as Array<Record<string, unknown>>) {
      const seatObj =
        raw.seats && typeof raw.seats === 'object'
          ? (raw.seats as Record<string, unknown>)
          : null
      const bookingObj =
        raw.bookings && typeof raw.bookings === 'object'
          ? (raw.bookings as Record<string, unknown>)
          : null

      const seatCode = seatObj?.seat_code
        ? String(seatObj.seat_code).trim().toUpperCase()
        : ''
      if (!seatCode) continue

      const seatStatus = String(raw.status ?? '')
      const bookingStatus = String(bookingObj?.status ?? '')

      if (seatStatus === 'BOOKED' || bookingStatus === 'PAID') {
        bookedSet.add(seatCode)
        lockedSet.delete(seatCode)
        continue
      }

      if (seatStatus === 'LOCKED' && bookingStatus === 'PENDING') {
        const lockUntilStr =
          (raw.locked_until ? String(raw.locked_until) : null) ??
          (bookingObj?.expires_at ? String(bookingObj.expires_at) : null)
        const lockUntilMs = lockUntilStr ? Date.parse(lockUntilStr) : 0
        if (lockUntilMs > nowMs && !bookedSet.has(seatCode)) {
          lockedSet.add(seatCode)
        }
      }
    }

    return jsonResponse({
      bookedSeatCodes: Array.from(bookedSet),
      lockedSeatCodes: Array.from(lockedSet),
    })
  } catch (err) {
    return jsonResponse(
      {
        error:
          err instanceof Error ? err.message : 'Gagal membaca status kursi.',
        bookedSeatCodes: [],
        lockedSeatCodes: [],
      },
      500,
    )
  }
})
