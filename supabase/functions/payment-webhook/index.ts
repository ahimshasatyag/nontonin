// Supabase Edge Function: payment-webhook
// Alur Step 5 -> 6: Verifikasi signature Midtrans / Xendit -> Panggil RPC settle_payment_from_webhook (service_role) -> Realtime update UI & Kursi 3D
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

async function sha512Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input)
  const digest = await crypto.subtle.digest('SHA-512', bytes)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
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
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return new Response(JSON.stringify({ ok: true, service: 'payment-webhook' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    const midtransServerKey = (Deno.env.get('MIDTRANS_SERVER_KEY') || '').trim()
    const xenditCallbackToken = (Deno.env.get('XENDIT_CALLBACK_TOKEN') || '').trim()

    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(
        JSON.stringify({ error: 'Supabase env belum lengkap' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } },
      )
    }

    const rawText = await req.text()
    if (!rawText.trim()) {
      return new Response(JSON.stringify({ ok: true, ignored: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    let payload: Record<string, unknown>
    try {
      payload = JSON.parse(rawText) as Record<string, unknown>
    } catch {
      return new Response(JSON.stringify({ ok: true, ignored: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    // Midtrans Dashboard URL verification test ping (never modifies database)
    const rawOrderId = String(payload.order_id || '')
    if (rawOrderId.startsWith('payment_notif_test_')) {
      return new Response(
        JSON.stringify({ ok: true, test: true, order_id: rawOrderId }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }

    // Branch 1: Xendit Callback Token verification
    const incomingXenditToken = req.headers.get('x-callback-token')
    let orderId = ''
    let gatewayTxId = ''
    let gatewayEventId = ''
    let eventStatus: 'SETTLED' | 'EXPIRED' | 'FAILED' | 'CANCELLED' | null =
      null

    if (incomingXenditToken !== null) {
      if (!xenditCallbackToken || incomingXenditToken !== xenditCallbackToken) {
        return new Response(JSON.stringify({ error: 'Invalid callback token' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      orderId = String(payload.external_id || payload.reference_id || '')
      gatewayTxId = String(payload.id || payload.payment_id || '')
      const rawStatus = String(payload.status || '').toUpperCase()
      gatewayEventId = `xendit-${gatewayTxId}-${rawStatus}`
      if (rawStatus === 'PAID' || rawStatus === 'SUCCEEDED' || rawStatus === 'COMPLETED') {
        eventStatus = 'SETTLED'
      } else if (rawStatus === 'EXPIRED') {
        eventStatus = 'EXPIRED'
      } else if (rawStatus === 'FAILED') {
        eventStatus = 'FAILED'
      } else if (rawStatus === 'CANCELLED') {
        eventStatus = 'CANCELLED'
      }
    } else {
      // Branch 2: Midtrans SHA-512 Signature verification
      orderId = String(payload.order_id || '')
      const statusCode = String(payload.status_code || '')
      const grossAmount = String(payload.gross_amount || '')
      const signatureKey = String(payload.signature_key || '')

      if (!midtransServerKey) {
        return new Response(
          JSON.stringify({ error: 'MIDTRANS_SERVER_KEY belum dikonfigurasi' }),
          { status: 500, headers: { 'Content-Type': 'application/json' } },
        )
      }

      const expectedSignature = await sha512Hex(
        `${orderId}${statusCode}${grossAmount}${midtransServerKey}`,
      )

      if (!signatureKey || signatureKey !== expectedSignature) {
        return new Response(JSON.stringify({ error: 'Invalid signature' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      const txStatus = String(payload.transaction_status || '')
      const fraudStatus =
        typeof payload.fraud_status === 'string'
          ? payload.fraud_status
          : undefined
      gatewayTxId = String(payload.transaction_id || '')
      gatewayEventId = `midtrans-${gatewayTxId || orderId}-${txStatus}`
      eventStatus = mapMidtransStatus(txStatus, fraudStatus)
    }

    if (!orderId || !eventStatus) {
      return new Response(
        JSON.stringify({ ok: true, ignored: true, reason: 'NON_TERMINAL_EVENT' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey)
    const { data, error } = await adminClient.rpc('settle_payment_from_webhook', {
      p_order_id: orderId,
      p_gateway_tx_id: gatewayTxId || null,
      p_gateway_event_id: gatewayEventId,
      p_event_status: eventStatus,
      p_payload: payload,
    })

    if (error) {
      return new Response(JSON.stringify({ ok: false, error: error.message }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : 'Webhook error',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    )
  }
})
