import { useEffect, useMemo, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { ApertureReveal, Reveal } from '@/components/motion/Reveal'
import {
  BTN_ACTIVE_GOLD,
  BTN_AMBER,
  BTN_DARK,
  BTN_DARK_FILL,
} from '@/components/ui/buttonStyles'
import { formatRupiah } from '@/features/booking/data/localSeed'
import { useBookingStore } from '@/features/booking/store/useBookingStore'
import {
  fetchActivePaymentFromSupabase,
  getChannelMeta,
  getCurrentSupabaseUser,
  isSupabasePaymentMode,
  PAYMENT_CHANNELS,
  requestPaymentInstruction,
  signInSupabaseEmail,
  signOutSupabase,
  signUpSupabaseEmail,
  subscribeToPaymentRealtime,
  syncPaymentStatusFromGateway,
} from '@/features/payment/services/paymentService'
import { getTmdbImageUrl } from '@/lib/tmdb'
import type {
  PaymentChannelCode,
  PaymentMethod,
  PaymentRecord,
  PaymentSessionContext,
} from '@/types/payment'

interface PaymentPageProps {
  session: PaymentSessionContext | null
  bookingId: string
  onBackToSeats: () => void
  onGoHome: () => void
}

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds))
  const m = Math.floor(safe / 60)
  const s = safe % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function formatVaGroups(va: string): string {
  return va.replace(/(\d{4})(?=\d)/g, '$1 ')
}

function formatDateTimeId(iso: string | null): string {
  if (!iso) return '-'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(d)
}

function getMidtransSimulatorUrl(payment: PaymentRecord): string {
  if (payment.payment_method === 'QRIS') {
    return 'https://simulator.sandbox.midtrans.com/v2/qris/index'
  }
  switch (payment.va_bank_code ?? payment.channel_code) {
    case 'BCA':
      return 'https://simulator.sandbox.midtrans.com/bca/va/index'
    case 'BNI':
      return 'https://simulator.sandbox.midtrans.com/bni/va/index'
    case 'BRI':
      return 'https://simulator.sandbox.midtrans.com/bri/va/index'
    case 'MANDIRI':
      return 'https://simulator.sandbox.midtrans.com/mandiri/bill/index'
    case 'PERMATA':
      return 'https://simulator.sandbox.midtrans.com/permata/va/index'
    default:
      return 'https://simulator.sandbox.midtrans.com/'
  }
}

export function PaymentPage({
  session,
  bookingId,
  onBackToSeats,
  onGoHome,
}: PaymentPageProps) {
  const markSeatsStatus = useBookingStore((s) => s.markSeatsStatus)

  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('QRIS')
  const [selectedChannel, setSelectedChannel] =
    useState<PaymentChannelCode>('QRIS')
  const [payment, setPayment] = useState<PaymentRecord | null>(null)
  const [paymentMode, setPaymentMode] = useState<'SUPABASE' | 'LOCAL_SIMULATION'>(
    () => (isSupabasePaymentMode() ? 'SUPABASE' : 'LOCAL_SIMULATION'),
  )
  const [authUser, setAuthUser] = useState<{
    id: string
    email: string | null
  } | null>(null)
  const [authEmail, setAuthEmail] = useState('demo@nontonin.id')
  const [authPassword, setAuthPassword] = useState('Nontonin123!')
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin')
  const [authLoading, setAuthLoading] = useState(false)
  const [authMessage, setAuthMessage] = useState<string | null>(null)
  const [isInitializing, setIsInitializing] = useState(true)
  const [isCreating, setIsCreating] = useState(false)
  const [isCheckingStatus, setIsCheckingStatus] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [realtimeConnected, setRealtimeConnected] = useState(false)
  const [copiedField, setCopiedField] = useState<string | null>(null)
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() => {
    if (!session?.expiresAt) return 600
    return Math.max(
      0,
      Math.floor((new Date(session.expiresAt).getTime() - Date.now()) / 1000),
    )
  })

  const effectiveBookingId = session?.bookingId ?? bookingId
  const vaChannels = useMemo(
    () => PAYMENT_CHANNELS.filter((c) => c.method === 'VIRTUAL_ACCOUNT'),
    [],
  )
  const activeChannelMeta = useMemo(
    () => getChannelMeta(payment?.channel_code ?? selectedChannel),
    [payment?.channel_code, selectedChannel],
  )

  // 1. Cek sesi Supabase Auth & apakah sudah ada instruksi pembayaran aktif (PENDING/SETTLED)
  useEffect(() => {
    let active = true
    const loadExisting = async () => {
      setIsInitializing(true)
      try {
        const user = await getCurrentSupabaseUser()
        if (!active) return
        setAuthUser(user)
        const existing =
          await fetchActivePaymentFromSupabase(effectiveBookingId)
        if (!active) return
        if (existing) {
          setPayment(existing)
          setPaymentMode('SUPABASE')
          setSelectedMethod(existing.payment_method)
          setSelectedChannel(existing.channel_code)
          if (existing.status === 'SETTLED' && session?.seatIds.length) {
            markSeatsStatus(session.seatIds, 'BOOKED')
          }
        }
      } finally {
        if (active) setIsInitializing(false)
      }
    }
    void loadExisting()
    return () => {
      active = false
    }
  }, [effectiveBookingId, markSeatsStatus, session?.seatIds])

  // 2. Subscribe Supabase Realtime pada tabel `public.payments` & `public.booking_seats`
  useEffect(() => {
    const unsubscribe = subscribeToPaymentRealtime(effectiveBookingId, {
      onPaymentChange: (updated) => {
        setPayment(updated)
        if (updated.status === 'SETTLED' && session?.seatIds.length) {
          markSeatsStatus(session.seatIds, 'BOOKED')
        } else if (
          (updated.status === 'EXPIRED' ||
            updated.status === 'FAILED' ||
            updated.status === 'CANCELLED') &&
          session?.seatIds.length
        ) {
          markSeatsStatus(session.seatIds, 'AVAILABLE')
        }
      },
      onSeatsBooked: () => {
        if (session?.seatIds.length) {
          markSeatsStatus(session.seatIds, 'BOOKED')
        }
      },
      onStatusChange: setRealtimeConnected,
    })
    return unsubscribe
  }, [effectiveBookingId, markSeatsStatus, session?.seatIds])

  // 2b. Fallback polling aktif tiap 4 detik saat PENDING di mode Supabase (antisipasi keterlambatan webhook Midtrans Sandbox)
  useEffect(() => {
    if (paymentMode !== 'SUPABASE' || payment?.status !== 'PENDING') return
    let active = true
    const runSync = async () => {
      const updated = await syncPaymentStatusFromGateway({
        bookingId: payment.booking_id,
        orderId: payment.order_id,
      })
      if (!active || !updated) return
      if (updated.status !== payment.status) {
        setPayment(updated)
        if (updated.status === 'SETTLED' && session?.seatIds.length) {
          markSeatsStatus(session.seatIds, 'BOOKED')
        } else if (
          (updated.status === 'EXPIRED' ||
            updated.status === 'FAILED' ||
            updated.status === 'CANCELLED') &&
          session?.seatIds.length
        ) {
          markSeatsStatus(session.seatIds, 'AVAILABLE')
        }
      }
    }
    const timer = window.setInterval(() => {
      void runSync()
    }, 4000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [
    paymentMode,
    payment?.status,
    payment?.booking_id,
    payment?.order_id,
    markSeatsStatus,
    session?.seatIds,
  ])

  // 3. Countdown batas waktu pembayaran (seat lock & payment expiry)
  const targetExpiresAt = payment?.expires_at ?? session?.expiresAt ?? null
  useEffect(() => {
    if (!targetExpiresAt || payment?.status === 'SETTLED') return
    const updateTimer = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(targetExpiresAt).getTime() - Date.now()) / 1000),
      )
      setRemainingSeconds(diff)
      if (diff === 0 && payment?.status === 'PENDING') {
        setPayment((prev) =>
          prev && prev.status === 'PENDING'
            ? { ...prev, status: 'EXPIRED' }
            : prev,
        )
        if (session?.seatIds.length) {
          markSeatsStatus(session.seatIds, 'AVAILABLE')
        }
      }
    }
    updateTimer()
    const timer = window.setInterval(updateTimer, 1000)
    return () => window.clearInterval(timer)
  }, [targetExpiresAt, payment?.status, markSeatsStatus, session?.seatIds])

  const handleManualCheckStatus = async () => {
    if (!payment || paymentMode !== 'SUPABASE') return
    setIsCheckingStatus(true)
    try {
      const updated = await syncPaymentStatusFromGateway({
        bookingId: payment.booking_id,
        orderId: payment.order_id,
      })
      if (updated) {
        setPayment(updated)
        if (updated.status === 'SETTLED' && session?.seatIds.length) {
          markSeatsStatus(session.seatIds, 'BOOKED')
        }
      }
    } finally {
      setIsCheckingStatus(false)
    }
  }

  const handleCopy = async (text: string, fieldKey: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedField(fieldKey)
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === fieldKey ? null : prev))
      }, 1800)
    } catch {
      // Clipboard API fallback ignored silently
    }
  }

  const handleSelectMethod = (method: PaymentMethod) => {
    setSelectedMethod(method)
    if (method === 'QRIS') {
      setSelectedChannel('QRIS')
    } else if (selectedChannel === 'QRIS') {
      setSelectedChannel('BCA')
    }
    setErrorMessage(null)
  }

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthLoading(true)
    setAuthMessage(null)
    setErrorMessage(null)
    try {
      if (authMode === 'signin') {
        const user = await signInSupabaseEmail(authEmail, authPassword)
        setAuthUser(user)
      } else {
        const res = await signUpSupabaseEmail(authEmail, authPassword)
        if (res.user) {
          setAuthUser(res.user)
        } else if (res.needsConfirmation) {
          setAuthMessage(
            'Akun berhasil didaftarkan. Cek email untuk konfirmasi, atau gunakan akun demo demo@nontonin.id.',
          )
        }
      }
    } catch (err) {
      setAuthMessage(
        err instanceof Error ? err.message : 'Autentikasi Supabase gagal.',
      )
    } finally {
      setAuthLoading(false)
    }
  }

  const handleQuickDemoSignIn = async () => {
    setAuthLoading(true)
    setAuthMessage(null)
    setErrorMessage(null)
    try {
      const user = await signInSupabaseEmail('demo@nontonin.id', 'Nontonin123!')
      setAuthEmail('demo@nontonin.id')
      setAuthPassword('Nontonin123!')
      setAuthUser(user)
    } catch (err) {
      setAuthMessage(
        err instanceof Error ? err.message : 'Gagal masuk ke akun demo.',
      )
    } finally {
      setAuthLoading(false)
    }
  }

  const handleSignOut = async () => {
    await signOutSupabase()
    setAuthUser(null)
    setPayment(null)
  }

  const handleCreateInstruction = async () => {
    if (!session) return
    if (remainingSeconds <= 0) {
      setErrorMessage(
        'Batas waktu kunci kursi sudah habis. Silakan pilih kursi ulang.',
      )
      return
    }
    setIsCreating(true)
    setErrorMessage(null)
    try {
      const res = await requestPaymentInstruction({
        session,
        paymentMethod: selectedMethod,
        channelCode: selectedChannel,
      })
      setPayment(res.payment)
      setPaymentMode(res.mode)
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Gagal membuat instruksi pembayaran.',
      )
    } finally {
      setIsCreating(false)
    }
  }

  // Simulasi callback webhook lokal saat Supabase belum dikonfigurasi
  const handleSimulateWebhook = (
    nextStatus: 'SETTLED' | 'EXPIRED' | 'REFUND_REQUIRED',
  ) => {
    if (!payment) return
    const nowIso = new Date().toISOString()
    setPayment({
      ...payment,
      status: nextStatus,
      paid_at:
        nextStatus === 'SETTLED' || nextStatus === 'REFUND_REQUIRED'
          ? nowIso
          : null,
      updated_at: nowIso,
    })
    if (session?.seatIds.length) {
      markSeatsStatus(
        session.seatIds,
        nextStatus === 'SETTLED' ? 'BOOKED' : 'AVAILABLE',
      )
    }
  }

  const posterThumb = session?.movie
    ? getTmdbImageUrl(session.movie.poster_path, 'w342')
    : null

  const subtotalAmount = payment?.amount ?? session?.subtotalAmount ?? 0
  const adminFee = payment?.admin_fee ?? activeChannelMeta.adminFee
  const totalAmount = payment?.total_amount ?? subtotalAmount + adminFee

  const currentStep =
    payment?.status === 'SETTLED' ? 3 : payment?.status === 'PENDING' ? 2 : 1

  const eTicketPayload = payment
    ? JSON.stringify({
        app: 'NONTONIN',
        bookingCode: session?.bookingCode ?? payment.booking_id.slice(0, 8),
        orderId: payment.order_id,
        movie: session?.movie?.title ?? 'Nontonin Ticket',
        venue: session?.showtime?.venueName ?? '',
        studio: session?.showtime?.studioName ?? '',
        showtime: session?.showtime?.timeLabel ?? '',
        seats: session?.seatCodes ?? [],
        status: 'PAID',
      })
    : ''

  if (!session && !payment && !isInitializing) {
    return (
      <div className="min-h-screen bg-[#12100c] pt-[74px] text-[#f4efe4] md:pt-[84px]">
        <section className="mx-auto max-w-[920px] px-5 py-12 md:px-10">
          <div className="border border-[#332b1c] bg-[#1b1812] p-8">
            <h1 className="font-display text-3xl font-extrabold uppercase text-[#ffc24a] md:text-4xl">
              Sesi Pembayaran Tidak Ditemukan
            </h1>
            <p className="mt-3 max-w-[58ch] text-sm leading-relaxed text-[#c2b8a3]">
              Silakan pilih film, jam tayang, dan kursi 3D terlebih dahulu untuk
              membuat transaksi QRIS atau Virtual Account.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onGoHome}
                className={`${BTN_AMBER} inline-flex min-h-11 items-center px-6 py-2.5 text-xs font-bold uppercase tracking-[0.08em]`}
              >
                <span className="relative z-[1]">Lihat Film Sedang Tayang</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#12100c] pt-[74px] text-[#f4efe4] md:pt-[84px]">
      <section
        aria-labelledby="payment-page-heading"
        className="mx-auto max-w-[1380px] px-5 py-7 md:px-10 md:py-10"
      >
        {/* Header Bar + Countdown + Realtime Status */}
        <Reveal
          y={18}
          className="mb-6 flex flex-col justify-between gap-4 border-b border-[#332b1c] pb-6 lg:flex-row lg:items-end"
        >
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onBackToSeats}
                className={`${BTN_DARK} inline-flex min-h-10 items-center px-3.5 py-2 text-xs font-bold uppercase tracking-[0.06em]`}
              >
                <span className="relative z-[1] inline-flex items-center gap-2">
                  <svg
                    aria-hidden="true"
                    width="14"
                    height="14"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M10 3.5L5.5 8l4.5 4.5" />
                  </svg>
                  <span>Kembali ke Kursi</span>
                </span>
              </button>

              <span className="inline-flex items-center gap-2 border border-[#3b311f] bg-[#1b1812] px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.07em] text-[#c2b8a3]">
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    realtimeConnected
                      ? 'bg-emerald-400'
                      : paymentMode === 'SUPABASE'
                        ? 'bg-[#ffc24a]'
                        : 'bg-[#e5a32b]'
                  }`}
                />
                {realtimeConnected
                  ? 'Supabase Realtime Aktif'
                  : paymentMode === 'SUPABASE'
                    ? 'Menghubungkan Realtime...'
                    : 'Mode Simulasi Lokal'}
              </span>
            </div>

            <ApertureReveal delay={0.04} className="mt-4">
              <h1
                id="payment-page-heading"
                className="font-display text-4xl font-extrabold uppercase leading-none tracking-[-0.02em] text-[#f4efe4] md:text-5xl"
              >
                {payment?.status === 'SETTLED'
                  ? 'E-Ticket Bioskop Aktif'
                  : 'Pembayaran Tiket'}
              </h1>
            </ApertureReveal>
            <p className="mt-2 max-w-[64ch] text-sm text-[#c2b8a3]">
              {payment?.status === 'SETTLED'
                ? 'Pembayaran terverifikasi lunas dan status kursi 3D telah dikunci permanen sebagai BOOKED.'
                : 'Pilih QRIS atau Virtual Account. Status pembayaran terpantau otomatis lewat Supabase Realtime.'}
            </p>
          </div>

          {payment?.status !== 'SETTLED' && (
            <div
              role="timer"
              aria-live="polite"
              className={`tabular flex items-center gap-3 border px-4 py-3 ${
                remainingSeconds <= 120
                  ? 'border-red-500/60 bg-red-950/30 text-red-200'
                  : 'border-[#4a3c22] bg-[#1b1812] text-[#ffd55a]'
              }`}
            >
              <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#c2b8a3]">
                Batas Kunci Kursi
              </div>
              <div className="font-display text-2xl font-extrabold leading-none">
                {formatCountdown(remainingSeconds)}
              </div>
            </div>
          )}
        </Reveal>

        {/* 3-Step Flow Indicator */}
        <ol
          aria-label="Tahapan pembayaran"
          className="mb-6 grid grid-cols-1 gap-2 sm:grid-cols-3"
        >
          {[
            { num: 1, title: 'Pilih QRIS / Bank VA' },
            { num: 2, title: 'Instruksi Bayar (PENDING)' },
            { num: 3, title: 'E-Ticket Aktif (SETTLED)' },
          ].map((step) => {
            const active = currentStep === step.num
            const done = currentStep > step.num
            return (
              <li
                key={step.num}
                className={`flex items-center gap-3 border px-4 py-3 text-xs font-bold uppercase tracking-[0.07em] ${
                  active
                    ? 'border-[#ffc24a] bg-[#241d11] text-[#ffd55a]'
                    : done
                      ? 'border-[#4a3c22] bg-[#1b1812] text-[#f4efe4]'
                      : 'border-[#2a2317] bg-[#16130e] text-[#8c8270]'
                }`}
              >
                <span
                  className={`inline-flex h-6 w-6 shrink-0 items-center justify-center text-[11px] font-extrabold ${
                    active || done
                      ? 'bg-[#ffc24a] text-[#0b0b0b]'
                      : 'border border-[#3b311f] text-[#8c8270]'
                  }`}
                >
                  {done ? '✓' : step.num}
                </span>
                <span>{step.title}</span>
              </li>
            )
          })}
        </ol>

        {/* Main 2-Column Payment Layout */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* LEFT: Main Payment Interaction Stage */}
          <div className="space-y-6 lg:col-span-8">
            {isInitializing ? (
              <div
                role="status"
                className="border border-[#332b1c] bg-[#1b1812] p-8 text-sm text-[#c2b8a3]"
              >
                Memeriksa status instruksi pembayaran...
              </div>
            ) : payment?.status === 'SETTLED' ? (
              /* ==================== STEP 3: UI TIKET AKTIF (E-TICKET QR) ==================== */
              <Reveal y={16}>
                <article className="border-2 border-[#ffc24a] bg-[#1b1812] p-6 md:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#332b1c] pb-5">
                    <div>
                      <span className="inline-block bg-[#ffc24a] px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#0b0b0b]">
                        Lunas · Kursi 3D Booked
                      </span>
                      <h2 className="mt-2.5 font-display text-3xl font-extrabold uppercase leading-none text-[#f4efe4] md:text-4xl">
                        {session?.movie?.title ?? 'Tiket Bioskop Nontonin'}
                      </h2>
                    </div>
                    <div className="text-left sm:text-right">
                      <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#c2b8a3]">
                        Kode Booking
                      </div>
                      <div className="tabular mt-0.5 font-display text-2xl font-extrabold tracking-[0.06em] text-[#ffd55a]">
                        {session?.bookingCode ??
                          payment.booking_id.slice(0, 8).toUpperCase()}
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-12 md:items-center">
                    <div className="flex flex-col items-center md:col-span-5">
                      <div className="border-2 border-[#ffc24a] bg-white p-4">
                        <QRCodeSVG
                          value={eTicketPayload}
                          size={196}
                          level="M"
                          includeMargin={false}
                        />
                      </div>
                      <p className="mt-2.5 text-center text-[11px] font-semibold uppercase tracking-[0.07em] text-[#c2b8a3]">
                        Tunjukkan QR di pintu masuk studio
                      </p>
                    </div>

                    <dl className="tabular space-y-3 text-sm md:col-span-7">
                      <div className="flex justify-between gap-4 border-b border-[#2b2416] pb-2.5">
                        <dt className="text-[#c2b8a3]">Bioskop</dt>
                        <dd className="text-right font-bold text-[#f4efe4]">
                          {session?.showtime?.venueName ?? 'Nontonin Cinema'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4 border-b border-[#2b2416] pb-2.5">
                        <dt className="text-[#c2b8a3]">Studio &amp; Jam</dt>
                        <dd className="text-right font-bold text-[#f4efe4]">
                          {session?.showtime
                            ? `${session.showtime.studioName} (${session.showtime.studioType}) · ${session.showtime.timeLabel}`
                            : '-'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4 border-b border-[#2b2416] pb-2.5">
                        <dt className="text-[#c2b8a3]">Nomor Kursi</dt>
                        <dd className="text-right font-extrabold text-[#ffc24a]">
                          {session?.seatCodes.join(', ') || '-'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4 border-b border-[#2b2416] pb-2.5">
                        <dt className="text-[#c2b8a3]">Order ID</dt>
                        <dd className="text-right font-mono text-xs text-[#f4efe4]">
                          {payment.order_id}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4 border-b border-[#2b2416] pb-2.5">
                        <dt className="text-[#c2b8a3]">Metode</dt>
                        <dd className="text-right font-bold text-[#f4efe4]">
                          {payment.payment_method === 'QRIS'
                            ? 'QRIS'
                            : `VA ${payment.va_bank_code ?? payment.channel_code}`}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4 border-b border-[#2b2416] pb-2.5">
                        <dt className="text-[#c2b8a3]">Waktu Lunas</dt>
                        <dd className="text-right text-xs font-semibold text-[#f4efe4]">
                          {formatDateTimeId(payment.paid_at)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4 pt-1">
                        <dt className="font-bold uppercase tracking-[0.06em] text-[#e5a32b]">
                          Total Dibayar
                        </dt>
                        <dd className="font-display text-2xl font-extrabold text-[#ffc24a]">
                          {formatRupiah(payment.total_amount)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="mt-7 flex flex-wrap gap-3 border-t border-[#332b1c] pt-5 print:hidden">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className={`${BTN_AMBER} inline-flex min-h-11 items-center px-6 py-2.5 text-xs font-bold uppercase tracking-[0.08em]`}
                    >
                      <span className="relative z-[1]">Cetak E-Ticket</span>
                    </button>
                    <button
                      type="button"
                      onClick={onBackToSeats}
                      className={`${BTN_DARK} inline-flex min-h-11 items-center px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em]`}
                    >
                      <span className="relative z-[1]">
                        Lihat Status Kursi 3D (Booked)
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={onGoHome}
                      className={`${BTN_DARK} inline-flex min-h-11 items-center px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em]`}
                    >
                      <span className="relative z-[1]">Kembali ke Beranda</span>
                    </button>
                  </div>
                </article>
              </Reveal>
            ) : payment &&
              (payment.status === 'EXPIRED' ||
                payment.status === 'FAILED' ||
                payment.status === 'CANCELLED' ||
                payment.status === 'REFUND_REQUIRED') ? (
              /* ==================== TERMINAL STATES: EXPIRED / FAILED / REFUND_REQUIRED ==================== */
              <div
                role="alert"
                className="border border-[#9a6a12] bg-[#1b1812] p-6 md:p-8"
              >
                <span className="inline-block border border-red-400/50 bg-red-950/40 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-red-200">
                  Status: {payment.status}
                </span>
                <h2 className="mt-3 font-display text-3xl font-extrabold uppercase text-[#ffc24a]">
                  {payment.status === 'REFUND_REQUIRED'
                    ? 'Pembayaran Terlambat — Perlu Pengembalian Dana'
                    : payment.status === 'EXPIRED'
                      ? 'Waktu Pembayaran & Kunci Kursi Habis'
                      : 'Pembayaran Tidak Berhasil'}
                </h2>
                <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-[#d7cfbf]">
                  {payment.status === 'REFUND_REQUIRED'
                    ? 'Dana masuk setelah batas kunci kursi berakhir, sehingga kursi otomatis dilepas kembali. Simpan Order ID berikut untuk proses refund otomatis/CS.'
                    : 'Kursi yang sempat dikunci telah dilepas kembali agar dapat dipesan ulang. Silakan pilih kursi kembali atau buat instruksi baru jika sesi masih berlaku.'}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-2 border border-[#332b1c] bg-[#12100c] px-4 py-3 text-xs">
                  <span className="text-[#c2b8a3]">Order ID:</span>
                  <code className="font-mono font-bold text-[#ffd55a]">
                    {payment.order_id}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy(payment.order_id, 'order-id')}
                    className="ml-auto border border-[#4a3c22] px-2.5 py-1 text-[11px] font-bold uppercase text-[#f4efe4] hover:border-[#ffc24a] hover:text-[#ffd55a]"
                  >
                    {copiedField === 'order-id' ? 'Tersalin!' : 'Salin'}
                  </button>
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={onBackToSeats}
                    className={`${BTN_AMBER} inline-flex min-h-11 items-center px-6 py-2.5 text-xs font-bold uppercase tracking-[0.08em]`}
                  >
                    <span className="relative z-[1]">Pilih Kursi Ulang</span>
                  </button>
                  <button
                    type="button"
                    onClick={onGoHome}
                    className={`${BTN_DARK} inline-flex min-h-11 items-center px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em]`}
                  >
                    <span className="relative z-[1]">Kembali ke Beranda</span>
                  </button>
                </div>
              </div>
            ) : payment?.status === 'PENDING' ? (
              /* ==================== STEP 2: INSTRUKSI PEMBAYARAN AKTIF (PENDING) ==================== */
              <div className="space-y-5">
                <div className="border border-[#4a3c22] bg-[#1b1812] p-6 md:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2d2518] pb-4">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#e5a32b]">
                        Menunggu Pembayaran · {payment.provider}
                      </span>
                      <h2 className="mt-1 font-display text-3xl font-extrabold uppercase leading-none text-[#f4efe4]">
                        {activeChannelMeta.label}
                      </h2>
                    </div>
                    <div className="tabular text-left sm:text-right">
                      <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#c2b8a3]">
                        Total Tagihan
                      </div>
                      <div className="font-display text-3xl font-extrabold text-[#ffc24a]">
                        {formatRupiah(payment.total_amount)}
                      </div>
                    </div>
                  </div>

                  {payment.payment_method === 'QRIS' ? (
                    /* QRIS Rendering via qrcode.react (qr_string) or qr_image_url */
                    <div className="mt-6 flex flex-col items-center gap-5 sm:flex-row sm:items-start">
                      <div className="flex flex-col items-center">
                        <div className="border-2 border-[#ffc24a] bg-white p-4 shadow-[0_12px_30px_rgba(0,0,0,0.45)]">
                          {payment.qr_string ? (
                            <QRCodeSVG
                              value={payment.qr_string}
                              size={220}
                              level="M"
                              includeMargin={false}
                            />
                          ) : payment.qr_image_url ? (
                            <img
                              src={payment.qr_image_url}
                              alt="Kode QRIS Pembayaran"
                              width={220}
                              height={220}
                              className="h-[220px] w-[220px] object-contain"
                            />
                          ) : null}
                        </div>
                        <span className="mt-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#ffd55a]">
                          QRIS Standar Nasional
                        </span>
                      </div>

                      <div className="flex-1 space-y-4">
                        <div className="border border-[#332b1c] bg-[#12100c] p-4">
                          <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#c2b8a3]">
                            Order ID Transaksi
                          </div>
                          <div className="mt-1 flex items-center justify-between gap-2">
                            <code className="truncate font-mono text-xs font-bold text-[#f4efe4]">
                              {payment.order_id}
                            </code>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopy(payment.order_id, 'qris-order')
                              }
                              className="shrink-0 border border-[#4a3c22] px-2.5 py-1 text-[11px] font-bold uppercase text-[#ffc24a] hover:border-[#ffc24a]"
                            >
                              {copiedField === 'qris-order'
                                ? 'Tersalin!'
                                : 'Salin'}
                            </button>
                          </div>
                        </div>

                        <div>
                          <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[#e5a32b]">
                            Cara Bayar dengan QRIS
                          </h3>
                          <ol className="mt-2.5 list-decimal space-y-2 pl-5 text-xs leading-relaxed text-[#d7cfbf]">
                            {activeChannelMeta.instructions.map((step) => (
                              <li key={step}>{step}</li>
                            ))}
                          </ol>
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Virtual Account Instruction Card */
                    <div className="mt-6 space-y-5">
                      <div className="border border-[#4a3c22] bg-[#12100c] p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="bg-[#ffc24a] px-2.5 py-1 text-xs font-extrabold uppercase tracking-[0.08em] text-[#0b0b0b]">
                            Bank {payment.va_bank_code ?? payment.channel_code}
                          </span>
                          <span className="text-xs font-semibold text-[#c2b8a3]">
                            Atas Nama:{' '}
                            <strong className="text-[#f4efe4]">
                              {payment.va_account_name ?? 'NONTONIN CINEMA ID'}
                            </strong>
                          </span>
                        </div>

                        <div className="mt-4">
                          <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#c2b8a3]">
                            Nomor Virtual Account
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-3">
                            <code className="tabular font-display text-3xl font-extrabold tracking-[0.06em] text-[#ffd55a] sm:text-4xl">
                              {payment.va_number
                                ? formatVaGroups(payment.va_number)
                                : '-'}
                            </code>
                            {payment.va_number && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(payment.va_number!, 'va-number')
                                }
                                className={`${BTN_DARK_FILL} inline-flex min-h-10 items-center px-4 py-2 text-xs font-bold uppercase tracking-[0.07em]`}
                              >
                                <span className="relative z-[1]">
                                  {copiedField === 'va-number'
                                    ? 'Nomor Tersalin!'
                                    : 'Salin Nomor VA'}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#2b2416] pt-3 text-xs">
                          <span className="text-[#c2b8a3]">
                            Nominal Transfer Tepat:{' '}
                            <strong className="tabular text-[#f4efe4]">
                              {formatRupiah(payment.total_amount)}
                            </strong>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(
                                String(Math.round(payment.total_amount)),
                                'va-amount',
                              )
                            }
                            className="link-underline-smooth text-[11px] font-bold uppercase tracking-[0.06em] text-[#ffc24a]"
                          >
                            {copiedField === 'va-amount'
                              ? 'Nominal Tersalin!'
                              : 'Salin Nominal'}
                          </button>
                        </div>
                      </div>

                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[#e5a32b]">
                          Petunjuk Transfer {activeChannelMeta.label}
                        </h3>
                        <ol className="mt-2.5 list-decimal space-y-2 pl-5 text-xs leading-relaxed text-[#d7cfbf]">
                          {activeChannelMeta.instructions.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    </div>
                  )}

                  {/* Realtime Listening Footer + Switch Method */}
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#2d2518] pt-5">
                    <div className="flex items-center gap-2.5 text-xs text-[#c2b8a3]">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#ffc24a]"
                      />
                      <span>
                        Halaman otomatis diperbarui ke E-Ticket begitu callback
                        pembayaran diterima.
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {paymentMode === 'SUPABASE' && (
                        <button
                          type="button"
                          disabled={isCheckingStatus}
                          onClick={handleManualCheckStatus}
                          className={`${BTN_AMBER} inline-flex min-h-10 items-center px-4 py-2 text-xs font-bold uppercase tracking-[0.07em]`}
                        >
                          <span className="relative z-[1]">
                            {isCheckingStatus
                              ? 'Mengecek...'
                              : 'Cek Status Pembayaran'}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setPayment(null)}
                        className={`${BTN_DARK} inline-flex min-h-10 items-center px-4 py-2 text-xs font-bold uppercase tracking-[0.07em]`}
                      >
                        <span className="relative z-[1]">
                          Ganti Metode Pembayaran
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Panduan Uji Bayar Midtrans Sandbox Simulator (saat terhubung Supabase + Midtrans nyata) */}
                {paymentMode === 'SUPABASE' && (
                  <div className="border border-[#4a3c22] bg-[#16130e] p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#ffc24a]">
                        Uji Bayar Midtrans Sandbox Simulator
                      </span>
                      <a
                        href={getMidtransSimulatorUrl(payment)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="link-underline-smooth text-xs font-bold uppercase tracking-[0.07em] text-[#ffd55a]"
                      >
                        Buka Midtrans Simulator
                      </a>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#c2b8a3]">
                      {payment.payment_method === 'QRIS'
                        ? 'Salin URL gambar QR Midtrans di bawah (bukan Order ID), lalu tempel ke kolom "QR Code Image Url" di Midtrans QRIS Simulator dan klik Scan QR -> Pay.'
                        : `Salin Nomor Virtual Account ${payment.va_bank_code ?? payment.channel_code} di atas, buka Midtrans Simulator di tautan kanan atas, tempel nomor VA lalu klik Inquire -> Pay.`}
                    </p>
                    {payment.payment_method === 'QRIS' &&
                      payment.qr_image_url && (
                        <div className="mt-3.5 space-y-2.5">
                          <div className="flex items-center justify-between gap-2 border border-[#332b1c] bg-[#12100c] px-3 py-2">
                            <code className="truncate font-mono text-[11px] text-[#ffd55a]">
                              {payment.qr_image_url}
                            </code>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopy(
                                  payment.qr_image_url!,
                                  'midtrans-qr-url',
                                )
                              }
                              className={`${BTN_DARK_FILL} inline-flex min-h-8 shrink-0 items-center px-3 py-1 text-[11px] font-bold uppercase tracking-[0.07em]`}
                            >
                              <span className="relative z-[1]">
                                {copiedField === 'midtrans-qr-url'
                                  ? 'Tersalin!'
                                  : 'Salin URL QR'}
                              </span>
                            </button>
                          </div>
                          <a
                            href={payment.qr_image_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="link-underline-smooth text-xs font-semibold text-[#c2b8a3] hover:text-[#ffd55a]"
                          >
                            Pratinjau Gambar QR Midtrans
                          </a>
                        </div>
                      )}
                  </div>
                )}

                {/* Sandbox Webhook Controls (hanya tampil di Mode Simulasi Lokal agar alur end-to-end dapat diuji) */}
                {paymentMode === 'LOCAL_SIMULATION' && (
                  <div className="border border-dashed border-[#6e4a0d] bg-[#16130e] p-5">
                    <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#ffc24a]">
                      Simulasi Callback Webhook (Mode Lokal — Belum Terhubung
                      Supabase)
                    </div>
                    <p className="mt-1 text-xs text-[#c2b8a3]">
                      Uji respons UI saat Edge Function{' '}
                      <code className="text-[#ffd55a]">payment-webhook</code>{' '}
                      menjalankan RPC{' '}
                      <code className="text-[#ffd55a]">
                        settle_payment_from_webhook
                      </code>{' '}
                      dan mengirim event Realtime ke frontend.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleSimulateWebhook('SETTLED')}
                        className={`${BTN_AMBER} inline-flex min-h-10 items-center px-4 py-2 text-xs font-bold uppercase tracking-[0.07em]`}
                      >
                        <span className="relative z-[1]">
                          Simulasikan Lunas (SETTLED)
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSimulateWebhook('EXPIRED')}
                        className={`${BTN_DARK} inline-flex min-h-10 items-center px-4 py-2 text-xs font-bold uppercase tracking-[0.07em]`}
                      >
                        <span className="relative z-[1]">
                          Simulasikan Kedaluwarsa (EXPIRED)
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSimulateWebhook('REFUND_REQUIRED')}
                        className={`${BTN_DARK} inline-flex min-h-10 items-center px-4 py-2 text-xs font-bold uppercase tracking-[0.07em]`}
                      >
                        <span className="relative z-[1]">
                          Simulasikan Telat Bayar (REFUND_REQUIRED)
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* ==================== STEP 1: AUTENTIKASI SUPABASE + PILIH METODE PEMBAYARAN ==================== */
              <div className="space-y-5">
                {isSupabasePaymentMode() && !authUser && (
                  <form
                    onSubmit={handleAuthSubmit}
                    className="border border-[#ffc24a]/60 bg-[#1b1812] p-6"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#ffc24a]">
                          Supabase Auth Diperlukan (RLS Aktif)
                        </span>
                        <h2 className="mt-1 font-display text-2xl font-extrabold uppercase text-[#f4efe4]">
                          {authMode === 'signin'
                            ? 'Masuk Akun untuk Bayar via Midtrans'
                            : 'Daftar Akun Baru'}
                        </h2>
                      </div>
                      <button
                        type="button"
                        disabled={authLoading}
                        onClick={handleQuickDemoSignIn}
                        className={`${BTN_AMBER} inline-flex min-h-10 items-center px-4 py-2 text-xs font-bold uppercase tracking-[0.07em]`}
                      >
                        <span className="relative z-[1]">
                          {authLoading
                            ? 'Masuk...'
                            : 'Masuk Cepat Akun Demo'}
                        </span>
                      </button>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="payment-auth-email"
                          className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#c2b8a3]"
                        >
                          Email
                        </label>
                        <input
                          id="payment-auth-email"
                          type="email"
                          required
                          value={authEmail}
                          onChange={(e) => setAuthEmail(e.target.value)}
                          className="mt-1 min-h-10 w-full border border-[#4a3c22] bg-[#12100c] px-3 text-sm text-[#f4efe4] focus:border-[#ffc24a] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="payment-auth-password"
                          className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#c2b8a3]"
                        >
                          Password
                        </label>
                        <input
                          id="payment-auth-password"
                          type="password"
                          required
                          minLength={6}
                          value={authPassword}
                          onChange={(e) => setAuthPassword(e.target.value)}
                          className="mt-1 min-h-10 w-full border border-[#4a3c22] bg-[#12100c] px-3 text-sm text-[#f4efe4] focus:border-[#ffc24a] focus:outline-none"
                        />
                      </div>
                    </div>

                    {authMessage && (
                      <p
                        role="alert"
                        className="mt-3 border border-[#6e4a0d] bg-[#12100c] px-3 py-2 text-xs text-[#ffd55a]"
                      >
                        {authMessage}
                      </p>
                    )}

                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <button
                        type="submit"
                        disabled={authLoading}
                        className={`${BTN_DARK_FILL} inline-flex min-h-10 items-center px-5 py-2 text-xs font-bold uppercase tracking-[0.07em]`}
                      >
                        <span className="relative z-[1]">
                          {authLoading
                            ? 'Memproses...'
                            : authMode === 'signin'
                              ? 'Masuk'
                              : 'Daftar'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode((m) =>
                            m === 'signin' ? 'signup' : 'signin',
                          )
                          setAuthMessage(null)
                        }}
                        className="link-underline-smooth text-xs font-semibold text-[#c2b8a3] hover:text-[#ffd55a]"
                      >
                        {authMode === 'signin'
                          ? 'Belum punya akun? Daftar'
                          : 'Sudah punya akun? Masuk'}
                      </button>
                    </div>
                  </form>
                )}

                {isSupabasePaymentMode() && authUser && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border border-[#332b1c] bg-[#16130e] px-4 py-2.5 text-xs">
                    <span className="text-[#c2b8a3]">
                      Masuk sebagai{' '}
                      <strong className="text-[#ffd55a]">
                        {authUser.email ?? authUser.id}
                      </strong>{' '}
                      (terhubung Midtrans Sandbox &amp; Supabase)
                    </span>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="link-underline-smooth text-[11px] font-bold uppercase tracking-[0.06em] text-[#c2b8a3] hover:text-[#ffc24a]"
                    >
                      Keluar
                    </button>
                  </div>
                )}

                <div className="border border-[#332b1c] bg-[#1b1812] p-6 md:p-7">
                <h2 className="font-display text-2xl font-extrabold uppercase text-[#f4efe4] md:text-3xl">
                  Pilih Metode Pembayaran
                </h2>
                <p className="mt-1.5 text-xs text-[#c2b8a3]">
                  Instruksi QRIS atau nomor Virtual Account dibuat lewat Edge
                  Function <code className="text-[#ffd55a]">create-payment</code>{' '}
                  dan disimpan aman di tabel{' '}
                  <code className="text-[#ffd55a]">public.payments</code>.
                </p>

                {/* Method Toggle: QRIS vs Virtual Account */}
                <div
                  role="tablist"
                  aria-label="Kategori metode pembayaran"
                  className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2"
                >
                  {(
                    [
                      {
                        method: 'QRIS' as const,
                        title: 'QRIS Instan',
                        desc: 'Scan dari semua e-wallet & mobile banking · Admin Rp 1.500',
                      },
                      {
                        method: 'VIRTUAL_ACCOUNT' as const,
                        title: 'Virtual Account Bank',
                        desc: 'BCA, Mandiri, BNI, BRI, Permata · Admin Rp 4.000',
                      },
                    ] as const
                  ).map((item) => {
                    const active = selectedMethod === item.method
                    return (
                      <button
                        key={item.method}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => handleSelectMethod(item.method)}
                        className={`${
                          active ? BTN_ACTIVE_GOLD : BTN_DARK
                        } flex flex-col items-start p-4 text-left`}
                      >
                        <span className="relative z-[1] text-sm font-extrabold uppercase tracking-[0.06em]">
                          {item.title}
                        </span>
                        <span className="relative z-[1] mt-1 text-xs font-normal text-[#c2b8a3]">
                          {item.desc}
                        </span>
                      </button>
                    )
                  })}
                </div>

                {/* Channel Details */}
                {selectedMethod === 'QRIS' ? (
                  <div className="mt-5 border border-[#3b311f] bg-[#12100c] p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-[#f4efe4]">
                          {PAYMENT_CHANNELS[0].label}
                        </div>
                        <p className="mt-1 text-xs text-[#c2b8a3]">
                          {PAYMENT_CHANNELS[0].subtitle}
                        </p>
                      </div>
                      <span className="tabular border border-[#4a3c22] bg-[#1b1812] px-3 py-1 text-xs font-bold text-[#ffd55a]">
                        Admin {formatRupiah(PAYMENT_CHANNELS[0].adminFee)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="mt-5">
                    <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#e5a32b]">
                      Pilih Bank Virtual Account
                    </div>
                    <div
                      role="radiogroup"
                      aria-label="Pilihan bank Virtual Account"
                      className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2"
                    >
                      {vaChannels.map((bank) => {
                        const active = selectedChannel === bank.channelCode
                        return (
                          <button
                            key={bank.channelCode}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setSelectedChannel(bank.channelCode)}
                            className={`${
                              active ? BTN_ACTIVE_GOLD : BTN_DARK
                            } flex items-center justify-between gap-3 p-3.5 text-left`}
                          >
                            <div className="relative z-[1] min-w-0">
                              <div className="text-xs font-extrabold uppercase tracking-[0.06em]">
                                {bank.label}
                              </div>
                              <div className="mt-0.5 truncate text-[11px] font-normal text-[#c2b8a3]">
                                {bank.subtitle}
                              </div>
                            </div>
                            <span className="relative z-[1] shrink-0 border border-[#4a3c22] bg-[#12100c] px-2 py-0.5 text-[10px] font-extrabold text-[#ffc24a]">
                              {bank.channelCode}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                {errorMessage && (
                  <div
                    role="alert"
                    className="mt-4 border border-red-500/50 bg-red-950/35 px-4 py-3 text-xs text-red-200"
                  >
                    {errorMessage}
                  </div>
                )}

                <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#2d2518] pt-5">
                  <div className="tabular">
                    <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#c2b8a3]">
                      Total Bayar
                    </div>
                    <div className="font-display text-3xl font-extrabold text-[#ffc24a]">
                      {formatRupiah(totalAmount)}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={
                      isCreating ||
                      remainingSeconds <= 0 ||
                      (isSupabasePaymentMode() && !authUser)
                    }
                    onClick={handleCreateInstruction}
                    className={`${BTN_AMBER} inline-flex min-h-12 items-center px-7 py-3 text-xs font-bold uppercase tracking-[0.08em]`}
                  >
                    <span className="relative z-[1]">
                      {isCreating
                        ? 'Membuat Instruksi...'
                        : selectedMethod === 'QRIS'
                          ? 'Buat Kode QRIS'
                          : `Buat Virtual Account ${selectedChannel}`}
                    </span>
                  </button>
                </div>
              </div>
              </div>
            )}
          </div>

          {/* RIGHT: Sticky Order Summary */}
          <aside className="lg:col-span-4">
            <div className="sticky top-[96px] border border-[#332b1c] bg-[#1b1812] p-5 md:p-6">
              <h2 className="text-xs font-bold uppercase tracking-[0.08em] text-[#e5a32b]">
                Ringkasan Pesanan
              </h2>

              <div className="mt-4 flex gap-3.5 border-b border-[#2d2518] pb-4">
                {posterThumb && (
                  <div className="aspect-[2/3] w-16 shrink-0 overflow-hidden border border-[#332b1c] bg-[#12100c]">
                    <img
                      src={posterThumb}
                      alt={
                        session?.movie
                          ? `Poster ${session.movie.title}`
                          : 'Poster film'
                      }
                      width={64}
                      height={96}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="font-display text-2xl font-extrabold uppercase leading-tight text-[#f4efe4]">
                    {session?.movie?.title ?? 'Tiket Nontonin'}
                  </div>
                  {session?.showtime && (
                    <p className="mt-1 text-xs leading-relaxed text-[#c2b8a3]">
                      {session.showtime.venueName}
                      <br />
                      {session.showtime.studioName} (
                      {session.showtime.studioType}) ·{' '}
                      <strong className="text-[#ffd55a]">
                        {session.showtime.timeLabel}
                      </strong>
                    </p>
                  )}
                </div>
              </div>

              {session && session.seatCodes.length > 0 && (
                <div className="mt-4 border-b border-[#2d2518] pb-4">
                  <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#c2b8a3]">
                    Kursi Dipilih ({session.seatCodes.length} Tiket)
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {session.seatCodes.map((code) => (
                      <span
                        key={code}
                        className="tabular border border-[#4a3c22] bg-[#12100c] px-2.5 py-1 text-xs font-bold text-[#ffd55a]"
                      >
                        {code}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <dl className="tabular mt-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#c2b8a3]">Subtotal Tiket</dt>
                  <dd className="font-semibold text-[#f4efe4]">
                    {formatRupiah(subtotalAmount)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#c2b8a3]">
                    Biaya Admin ({activeChannelMeta.channelCode})
                  </dt>
                  <dd className="font-semibold text-[#f4efe4]">
                    {formatRupiah(adminFee)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-2 border-t border-[#2d2518] pt-3">
                  <dt className="text-xs font-bold uppercase tracking-[0.07em] text-[#e5a32b]">
                    Total Pembayaran
                  </dt>
                  <dd className="font-display text-2xl font-extrabold text-[#ffc24a]">
                    {formatRupiah(totalAmount)}
                  </dd>
                </div>
              </dl>

              {session?.bookingCode && (
                <div className="mt-4 border-t border-[#2d2518] pt-3 text-[11px] text-[#8c8270]">
                  Booking Ref:{' '}
                  <span className="font-mono text-[#c2b8a3]">
                    {session.bookingCode}
                  </span>
                </div>
              )}
            </div>
          </aside>
        </div>
      </section>
    </div>
  )
}
