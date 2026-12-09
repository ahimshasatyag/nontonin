// Supabase Edge Function: check-payment-status
// Sinkronisasi aktif ke Midtrans GET /v2/{order_id}/status jika callback webhook tertunda atau belum terkirim.
// Tetap memanggil RPC settle_payment_from_webhook (idempotent + FOR UPDATE + LOCKED -> BOOKED).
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

function mapMidtransStatus(
  transactionStatus: string,
  fraudStatus?: string,
): 'SETTLED' | 'EXPIRED' | 'FAILED' | 'CANCELLED' | null {
  switch (transactionStatus) {
    case 'settlement':
      return 'SETTLED'
    case 'capture':
      return fraudStatus === 'challenge' ? null : 'SETTLED'
    case 'expire':
      return 'EXPIRED'
    case 'cancel':
      return 'CANCELLED'
    case 'deny':
    case 'failure':
      return 'FAILED'
    default:
      return null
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
      order_id?: string
    }
    const bookingId = body.booking_id?.trim()
    const orderIdInput = body.order_id?.trim()

    if (!bookingId && !orderIdInput) {
      return jsonResponse({ error: 'booking_id atau order_id wajib diisi' }, 400)
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey)
    let query = adminClient
      .from('payments')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)

    if (orderIdInput) {
      query = query.eq('order_id', orderIdInput)
    } else if (bookingId) {
      query = query.eq('booking_id', bookingId)
    }

    const { data: payment, error: findErr } = await query.maybeSingle()
    if (findErr || !payment) {
      return jsonResponse({ error: 'Data pembayaran tidak ditemukan' }, 404)
    }

    if (payment.status !== 'PENDING' || !midtransServerKey) {
      return jsonResponse({ payment, synced: false }, 200)
    }

    const baseApi = isProduction
      ? 'https://api.midtrans.com'
      : 'https://api.sandbox.midtrans.com'
    const auth = `Basic ${btoa(`${midtransServerKey}:`)}`

    const midtransRes = await fetch(
      `${baseApi}/v2/${encodeURIComponent(String(payment.order_id))}/status`,
      { headers: { Accept: 'application/json', Authorization: auth } },
    )

    const midtransData = (await midtransRes.json()) as Record<string, unknown>
    const txStatus = String(midtransData.transaction_status || '')
    const fraudStatus =
      typeof midtransData.fraud_status === 'string'
        ? midtransData.fraud_status
        : undefined
    const mapped = mapMidtransStatus(txStatus, fraudStatus)

    if (!mapped) {
      return jsonResponse(
        { payment, synced: false, gateway_status: txStatus || 'pending' },
        200,
      )
    }

    const gatewayTxId =
      typeof midtransData.transaction_id === 'string'
        ? midtransData.transaction_id
        : String(payment.gateway_transaction_id || '')
    const eventId = `midtrans-sync-${gatewayTxId || payment.order_id}-${txStatus}`

    const { error: settleErr } = await adminClient.rpc(
      'settle_payment_from_webhook',
      {
        p_order_id: String(payment.order_id),
        p_gateway_tx_id: gatewayTxId || null,
        p_gateway_event_id: eventId,
        p_event_status: mapped,
        p_payload: midtransData,
      },
    )

    if (settleErr) {
      return jsonResponse({ error: settleErr.message }, 500)
    }

    const { data: refreshed } = await adminClient
      .from('payments')
      .select('*')
      .eq('id', payment.id)
      .single()

    return jsonResponse(
      { payment: refreshed ?? payment, synced: true, gateway_status: txStatus },
      200,
    )
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      500,
    )
  }
})
