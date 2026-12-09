-- ============================================================================
-- Nontonin Payment Schema (QRIS & Virtual Account) + RPCs + Realtime + Cron
-- ============================================================================

-- 1. Tabel Utama Pembayaran (Menampung QRIS & Virtual Account)
CREATE TABLE IF NOT EXISTS public.payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id),

    -- Referensi ke Payment Gateway (Midtrans / Xendit / dll.)
    order_id VARCHAR(64) NOT NULL UNIQUE,
    provider VARCHAR(30) NOT NULL DEFAULT 'MIDTRANS',
    gateway_transaction_id VARCHAR(120) NULL,

    -- Metode & Kanal Pembayaran
    payment_method VARCHAR(20) NOT NULL
        CHECK (payment_method IN ('QRIS', 'VIRTUAL_ACCOUNT')),
    channel_code VARCHAR(30) NOT NULL, -- Contoh: 'QRIS', 'BCA', 'BNI', 'BRI', 'MANDIRI', 'PERMATA'

    -- Nominal (dalam Rupiah)
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    admin_fee NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (admin_fee >= 0),
    total_amount NUMERIC(12, 2) GENERATED ALWAYS AS (amount + admin_fee) STORED,

    -- Field Khusus QRIS
    qr_string TEXT NULL,               -- String QR mentah untuk dirender di React (qrcode.react)
    qr_image_url TEXT NULL,            -- URL gambar QR dari gateway (opsional)

    -- Field Khusus Virtual Account
    va_number VARCHAR(50) NULL,
    va_bank_code VARCHAR(20) NULL,     -- 'BCA', 'BRI', 'BNI', 'MANDIRI', 'PERMATA'
    va_account_name VARCHAR(100) NULL,

    -- Status & Masa Berlaku
    status VARCHAR(25) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'SETTLED', 'EXPIRED', 'FAILED', 'CANCELLED', 'REFUND_REQUIRED')),
    expires_at TIMESTAMPTZ NOT NULL,
    paid_at TIMESTAMPTZ NULL,
    raw_gateway_response JSONB NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Validasi kondisional: QRIS wajib punya data QR, VA wajib punya nomor & bank VA
    CONSTRAINT chk_payment_payload_by_method CHECK (
        (
            payment_method = 'QRIS'
            AND (qr_string IS NOT NULL OR qr_image_url IS NOT NULL)
            AND va_number IS NULL
        )
        OR
        (
            payment_method = 'VIRTUAL_ACCOUNT'
            AND va_number IS NOT NULL
            AND va_bank_code IS NOT NULL
            AND qr_string IS NULL
        )
    )
);

-- Mencegah 1 booking memiliki lebih dari 1 pembayaran aktif (PENDING atau SETTLED) secara bersamaan
CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_active_booking
    ON public.payments (booking_id)
    WHERE status IN ('PENDING', 'SETTLED');

CREATE INDEX IF NOT EXISTS idx_payments_user_status
    ON public.payments (user_id, status);

CREATE INDEX IF NOT EXISTS idx_payments_pending_expiry
    ON public.payments (status, expires_at)
    WHERE status = 'PENDING';

-- 2. Tabel Audit Log Webhook (Untuk Idempotency & Debugging Callback Gateway)
CREATE TABLE IF NOT EXISTS public.payment_webhook_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id VARCHAR(64) NOT NULL,
    gateway_event_id VARCHAR(120) NULL UNIQUE,
    event_status VARCHAR(40) NOT NULL,
    payload JSONB NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Row Level Security (RLS)
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_webhook_logs ENABLE ROW LEVEL SECURITY;

-- User hanya boleh membaca instruksi pembayaran miliknya sendiri
-- INSERT/UPDATE tidak dibuka untuk client (harus lewat Edge Function / service_role)
DROP POLICY IF EXISTS "Users can view own payments" ON public.payments;
CREATE POLICY "Users can view own payments"
    ON public.payments
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

-- 4. Aktifkan Supabase Realtime agar UI QR/VA langsung tahu begitu status berubah SETTLED
ALTER PUBLICATION supabase_realtime ADD TABLE public.payments;

-- 5. RPC: Buat Instruksi Pembayaran (Dipanggil Edge Function create-payment dengan service_role)
CREATE OR REPLACE FUNCTION public.create_payment_instruction(
    p_booking_id UUID,
    p_user_id UUID,
    p_order_id VARCHAR,
    p_provider VARCHAR,
    p_payment_method VARCHAR,
    p_channel_code VARCHAR,
    p_admin_fee NUMERIC,
    p_expires_at TIMESTAMPTZ,
    p_gateway_tx_id VARCHAR DEFAULT NULL,
    p_qr_string TEXT DEFAULT NULL,
    p_qr_image_url TEXT DEFAULT NULL,
    p_va_number VARCHAR DEFAULT NULL,
    p_va_bank_code VARCHAR DEFAULT NULL,
    p_va_account_name VARCHAR DEFAULT NULL,
    p_raw_response JSONB DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_booking RECORD;
    v_effective_expiry TIMESTAMPTZ;
    v_payment public.payments%ROWTYPE;
BEGIN
    -- Kunci baris booking agar tidak bentrok dengan proses expiry atau request ganda
    SELECT id, user_id, total_amount, status, expires_at
    INTO v_booking
    FROM public.bookings
    WHERE id = p_booking_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'BOOKING_NOT_FOUND';
    END IF;

    IF v_booking.user_id <> p_user_id THEN
        RAISE EXCEPTION 'FORBIDDEN_BOOKING_OWNER';
    END IF;

    IF v_booking.status <> 'PENDING' OR v_booking.expires_at <= NOW() THEN
        RAISE EXCEPTION 'BOOKING_EXPIRED_OR_INVALID';
    END IF;

    -- Batalkan instruksi PENDING lama jika user mengganti metode bayar (misal VA -> QRIS)
    UPDATE public.payments
    SET status = 'CANCELLED',
        updated_at = NOW()
    WHERE booking_id = p_booking_id
      AND status = 'PENDING';

    -- Batas waktu bayar tidak boleh melebihi batas waktu kunci kursi (seat lock)
    v_effective_expiry := LEAST(p_expires_at, v_booking.expires_at);

    INSERT INTO public.payments (
        booking_id,
        user_id,
        order_id,
        provider,
        gateway_transaction_id,
        payment_method,
        channel_code,
        amount,
        admin_fee,
        qr_string,
        qr_image_url,
        va_number,
        va_bank_code,
        va_account_name,
        status,
        expires_at,
        raw_gateway_response
    )
    VALUES (
        p_booking_id,
        p_user_id,
        p_order_id,
        p_provider,
        p_gateway_tx_id,
        p_payment_method,
        p_channel_code,
        v_booking.total_amount,
        COALESCE(p_admin_fee, 0),
        p_qr_string,
        p_qr_image_url,
        p_va_number,
        p_va_bank_code,
        p_va_account_name,
        'PENDING',
        v_effective_expiry,
        p_raw_response
    )
    RETURNING * INTO v_payment;

    RETURN to_jsonb(v_payment);
END;
$$;

-- 6. RPC: Settlement dari Webhook Gateway (Idempotent + FOR UPDATE + LOCKED -> BOOKED)
CREATE OR REPLACE FUNCTION public.settle_payment_from_webhook(
    p_order_id VARCHAR,
    p_gateway_tx_id VARCHAR,
    p_gateway_event_id VARCHAR,
    p_event_status VARCHAR, -- 'SETTLED' | 'EXPIRED' | 'FAILED' | 'CANCELLED'
    p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_payment public.payments%ROWTYPE;
    v_total_seats INT;
    v_booked_seats INT;
BEGIN
    INSERT INTO public.payment_webhook_logs (order_id, gateway_event_id, event_status, payload)
    VALUES (p_order_id, p_gateway_event_id, p_event_status, p_payload)
    ON CONFLICT (gateway_event_id) DO NOTHING;

    SELECT *
    INTO v_payment
    FROM public.payments
    WHERE order_id = p_order_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'reason', 'PAYMENT_NOT_FOUND');
    END IF;

    IF v_payment.status IN ('SETTLED', 'REFUND_REQUIRED') THEN
        RETURN jsonb_build_object(
            'ok', true,
            'idempotent', true,
            'status', v_payment.status,
            'booking_id', v_payment.booking_id
        );
    END IF;

    PERFORM 1
    FROM public.bookings
    WHERE id = v_payment.booking_id
    FOR UPDATE;

    IF p_event_status IN ('EXPIRED', 'FAILED', 'CANCELLED') THEN
        UPDATE public.payments
        SET status = p_event_status,
            gateway_transaction_id = COALESCE(p_gateway_tx_id, gateway_transaction_id),
            raw_gateway_response = p_payload,
            updated_at = NOW()
        WHERE id = v_payment.id;

        UPDATE public.booking_seats
        SET status = 'EXPIRED',
            locked_until = NULL
        WHERE booking_id = v_payment.booking_id
          AND status = 'LOCKED';

        UPDATE public.bookings
        SET status = CASE WHEN p_event_status = 'CANCELLED' THEN 'CANCELLED' ELSE 'EXPIRED' END
        WHERE id = v_payment.booking_id
          AND status = 'PENDING';

        RETURN jsonb_build_object(
            'ok', true,
            'status', p_event_status,
            'booking_id', v_payment.booking_id
        );
    END IF;

    IF p_event_status = 'SETTLED' THEN
        SELECT COUNT(*)
        INTO v_total_seats
        FROM public.booking_seats
        WHERE booking_id = v_payment.booking_id;

        UPDATE public.booking_seats
        SET status = 'BOOKED',
            locked_until = NULL
        WHERE booking_id = v_payment.booking_id
          AND status = 'LOCKED'
          AND locked_until > NOW();

        GET DIAGNOSTICS v_booked_seats = ROW_COUNT;

        IF v_booked_seats = v_total_seats AND v_total_seats > 0 THEN
            UPDATE public.bookings
            SET status = 'PAID',
                paid_at = NOW()
            WHERE id = v_payment.booking_id;

            UPDATE public.payments
            SET status = 'SETTLED',
                gateway_transaction_id = COALESCE(p_gateway_tx_id, gateway_transaction_id),
                paid_at = NOW(),
                raw_gateway_response = p_payload,
                updated_at = NOW()
            WHERE id = v_payment.id;

            RETURN jsonb_build_object(
                'ok', true,
                'status', 'SETTLED',
                'booking_id', v_payment.booking_id,
                'booked_seats', v_booked_seats
            );
        ELSE
            UPDATE public.booking_seats
            SET status = 'EXPIRED',
                locked_until = NULL
            WHERE booking_id = v_payment.booking_id
              AND status IN ('LOCKED', 'BOOKED');

            UPDATE public.bookings
            SET status = 'REFUND_REQUIRED'
            WHERE id = v_payment.booking_id;

            UPDATE public.payments
            SET status = 'REFUND_REQUIRED',
                gateway_transaction_id = COALESCE(p_gateway_tx_id, gateway_transaction_id),
                paid_at = NOW(),
                raw_gateway_response = p_payload,
                updated_at = NOW()
            WHERE id = v_payment.id;

            RETURN jsonb_build_object(
                'ok', false,
                'status', 'REFUND_REQUIRED',
                'reason', 'SEAT_LOCK_EXPIRED_BEFORE_SETTLEMENT',
                'booking_id', v_payment.booking_id
            );
        END IF;
    END IF;

    RETURN jsonb_build_object('ok', false, 'reason', 'UNHANDLED_STATUS');
END;
$$;

REVOKE ALL ON FUNCTION public.create_payment_instruction FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_payment_instruction TO service_role;

REVOKE ALL ON FUNCTION public.settle_payment_from_webhook FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.settle_payment_from_webhook TO service_role;

-- 7. RPC: Cron pembersihan booking kedaluwarsa tiap menit
CREATE OR REPLACE FUNCTION public.expire_unpaid_bookings()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_expired_count INT;
BEGIN
    WITH expired_bookings AS (
        UPDATE public.bookings
        SET status = 'EXPIRED'
        WHERE status = 'PENDING'
          AND expires_at <= NOW()
        RETURNING id
    ),
    expired_payments AS (
        UPDATE public.payments p
        SET status = 'EXPIRED',
            updated_at = NOW()
        FROM expired_bookings eb
        WHERE p.booking_id = eb.id
          AND p.status = 'PENDING'
    ),
    released_seats AS (
        UPDATE public.booking_seats bs
        SET status = 'EXPIRED',
            locked_until = NULL
        FROM expired_bookings eb
        WHERE bs.booking_id = eb.id
          AND bs.status = 'LOCKED'
    )
    SELECT COUNT(*) INTO v_expired_count FROM expired_bookings;

    RETURN v_expired_count;
END;
$$;

-- Aktifkan ekstensi pg_cron di Dashboard Supabase lalu jalankan:
-- SELECT cron.schedule('expire-unpaid-cinema-bookings', '* * * * *', $$SELECT public.expire_unpaid_bookings();$$);
