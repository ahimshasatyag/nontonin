import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AnimatePresence,
  motion,
  useAnimationControls,
  useReducedMotion,
} from 'motion/react'
import { QRCodeSVG } from 'qrcode.react'
import {
  ApertureReveal,
  EASE_EXIT,
  EASE_OUT_EXPO,
  Reveal,
} from '@/components/motion/Reveal'
import {
  BTN_AMBER,
  BTN_DARK,
  BTN_DARK_FILL,
} from '@/components/ui/buttonStyles'
import { formatRupiah } from '@/features/cinema-3d/data/localSeed'
import { useBookingStore } from '@/features/cinema-3d/store/useBookingStore'
import { ExitPaymentModal } from '@/features/payment/components/ExitPaymentModal'
import { PaymentSuccessModal } from '@/features/payment/components/PaymentSuccessModal'
import { PaymentTimeoutModal } from '@/features/payment/components/PaymentTimeoutModal'
import {
  fetchActivePaymentFromSupabase,
  getChannelMeta,
  isSupabasePaymentMode,
  PAYMENT_CHANNELS,
  requestPaymentInstruction,
  subscribeToPaymentRealtime,
  syncPaymentStatusFromGateway,
} from '@/features/payment/services/paymentService'
import { getTmdbImageUrl } from '@/lib/tmdb'
import {
  buildTicketFromPayment,
  isTicketIncomplete,
  useTicketStore,
} from '@/features/ticket/store/useTicketStore'
import { useAuthStore } from '@/stores/useAuthStore'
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
  onOpenLogin: () => void
  onOpenTicket?: (bookingId?: string) => void
}

type CreateButtonState = 'idle' | 'loading' | 'success' | 'error'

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

export function PaymentPage({
  session,
  bookingId,
  onBackToSeats,
  onGoHome,
  onOpenLogin,
  onOpenTicket,
}: PaymentPageProps) {
  const reduced = Boolean(useReducedMotion())
  const authUser = useAuthStore((s) => s.user)
  const markSeatsStatus = useBookingStore((s) => s.markSeatsStatus)
  const setActiveTicket = useTicketStore((s) => s.setActiveTicket)
  const recordBookedSeats = useBookingStore((s) => s.recordBookedSeats)

  const markSessionSeatsBooked = useCallback(() => {
    if (!session) return
    if (session.seatIds.length > 0) {
      markSeatsStatus(session.seatIds, 'BOOKED')
    }
    if (session.showtime?.id && session.seatCodes.length > 0) {
      recordBookedSeats(session.showtime.id, session.seatCodes)
    }
  }, [session, markSeatsStatus, recordBookedSeats])

  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('QRIS')
  const [selectedChannel, setSelectedChannel] =
    useState<PaymentChannelCode>('QRIS')
  const [payment, setPayment] = useState<PaymentRecord | null>(null)
  const [paymentMode, setPaymentMode] = useState<'SUPABASE' | 'LOCAL_SIMULATION'>(
    () => (isSupabasePaymentMode() ? 'SUPABASE' : 'LOCAL_SIMULATION'),
  )
  const [isInitializing, setIsInitializing] = useState(true)
  const [createState, setCreateState] = useState<CreateButtonState>('idle')
  const [confirmExitOpen, setConfirmExitOpen] = useState(false)
  const [timeoutModalOpen, setTimeoutModalOpen] = useState(false)
  const [successModalOpen, setSuccessModalOpen] = useState(false)
  const [isCheckingStatus, setIsCheckingStatus] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [copiedField, setCopiedField] = useState<string | null>(null)
  const createButtonShakeControls = useAnimationControls()
  const createFeedbackTimerRef = useRef<number | null>(null)
  const successModalTimerRef = useRef<number | null>(null)
  const hasShownSuccessModalRef = useRef(false)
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

  const triggerSettledSuccessModal = useCallback(
    (settledPayment: PaymentRecord) => {
      markSessionSeatsBooked()
      setConfirmExitOpen(false)
      setTimeoutModalOpen(false)
      if (hasShownSuccessModalRef.current) {
        setPayment(settledPayment)
        return
      }
      hasShownSuccessModalRef.current = true
      setSuccessModalOpen(true)
      if (successModalTimerRef.current !== null) {
        window.clearTimeout(successModalTimerRef.current)
      }
      successModalTimerRef.current = window.setTimeout(
        () => {
          setPayment(settledPayment)
          setSuccessModalOpen(false)
          successModalTimerRef.current = null
        },
        reduced ? 900 : 2400,
      )
    },
    [markSessionSeatsBooked, reduced],
  )

  useEffect(() => {
    return () => {
      if (successModalTimerRef.current !== null) {
        window.clearTimeout(successModalTimerRef.current)
        successModalTimerRef.current = null
      }
    }
  }, [])

  // 1. Cek apakah sudah ada instruksi pembayaran aktif (PENDING/SETTLED) milik user di Supabase
  useEffect(() => {
    let active = true
    const loadExisting = async () => {
      setIsInitializing(true)
      try {
        if (!authUser) {
          return
        }
        const existing =
          await fetchActivePaymentFromSupabase(effectiveBookingId)
        if (!active) return
        if (existing) {
          setPayment(existing)
          setPaymentMode('SUPABASE')
          setSelectedMethod(existing.payment_method)
          setSelectedChannel(existing.channel_code)
          if (existing.status === 'SETTLED') {
            hasShownSuccessModalRef.current = true
            markSessionSeatsBooked()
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
  }, [authUser, effectiveBookingId, markSessionSeatsBooked])

  // 2. Subscribe Supabase Realtime pada tabel `public.payments` & `public.booking_seats`
  useEffect(() => {
    const unsubscribe = subscribeToPaymentRealtime(effectiveBookingId, {
      onPaymentChange: (updated) => {
        if (updated.status === 'SETTLED') {
          triggerSettledSuccessModal(updated)
          return
        }
        setPayment(updated)
        if (
          (updated.status === 'EXPIRED' ||
            updated.status === 'FAILED' ||
            updated.status === 'CANCELLED') &&
          session?.seatIds.length
        ) {
          markSeatsStatus(session.seatIds, 'AVAILABLE')
        }
      },
      onSeatsBooked: () => {
        markSessionSeatsBooked()
      },
    })
    return unsubscribe
  }, [
    effectiveBookingId,
    markSeatsStatus,
    markSessionSeatsBooked,
    session?.seatIds,
    triggerSettledSuccessModal,
  ])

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
        if (updated.status === 'SETTLED') {
          triggerSettledSuccessModal(updated)
          return
        }
        setPayment(updated)
        if (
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
    triggerSettledSuccessModal,
  ])

  // 3. Countdown batas waktu pembayaran (seat lock & payment expiry)
  const targetExpiresAt = payment?.expires_at ?? session?.expiresAt ?? null
  useEffect(() => {
    if (
      !targetExpiresAt ||
      payment?.status === 'SETTLED' ||
      successModalOpen
    ) {
      return
    }
    const updateTimer = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(targetExpiresAt).getTime() - Date.now()) / 1000),
      )
      setRemainingSeconds(diff)
      if (diff === 0) {
        setConfirmExitOpen(false)
        setTimeoutModalOpen(true)
        if (payment?.status === 'PENDING') {
          setPayment((prev) =>
            prev && prev.status === 'PENDING'
              ? { ...prev, status: 'EXPIRED' }
              : prev,
          )
        }
        if (session?.seatIds.length) {
          markSeatsStatus(session.seatIds, 'AVAILABLE')
        }
      }
    }
    updateTimer()
    const timer = window.setInterval(updateTimer, 1000)
    return () => window.clearInterval(timer)
  }, [
    targetExpiresAt,
    payment?.status,
    successModalOpen,
    markSeatsStatus,
    session?.seatIds,
  ])

  const handleManualCheckStatus = async () => {
    if (!payment || paymentMode !== 'SUPABASE') return
    setIsCheckingStatus(true)
    try {
      const updated = await syncPaymentStatusFromGateway({
        bookingId: payment.booking_id,
        orderId: payment.order_id,
      })
      if (updated) {
        if (updated.status === 'SETTLED') {
          triggerSettledSuccessModal(updated)
        } else {
          setPayment(updated)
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

  const clearCreateFeedbackTimer = useCallback(() => {
    if (createFeedbackTimerRef.current !== null) {
      window.clearTimeout(createFeedbackTimerRef.current)
      createFeedbackTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => {
      clearCreateFeedbackTimer()
    }
  }, [clearCreateFeedbackTimer])

  const handleRequestBack = () => {
    if (payment?.status === 'SETTLED') {
      onBackToSeats()
      return
    }
    setConfirmExitOpen(true)
  }

  const handleConfirmExitPayment = () => {
    clearCreateFeedbackTimer()
    if (session?.seatIds.length && payment?.status !== 'SETTLED') {
      markSeatsStatus(session.seatIds, 'AVAILABLE')
    }
    setConfirmExitOpen(false)
    onBackToSeats()
  }

  const handleTimeoutReturnToSeats = () => {
    clearCreateFeedbackTimer()
    if (session?.seatIds.length && payment?.status !== 'SETTLED') {
      markSeatsStatus(session.seatIds, 'AVAILABLE')
    }
    setTimeoutModalOpen(false)
    onBackToSeats()
  }

  const triggerCreateError = (message: string) => {
    clearCreateFeedbackTimer()
    setErrorMessage(message)
    setCreateState('error')
    if (!reduced) {
      void createButtonShakeControls.start({
        x: [0, -6, 6, -4, 4, 0],
        transition: { duration: 0.36, ease: EASE_OUT_EXPO },
      })
    }
    createFeedbackTimerRef.current = window.setTimeout(() => {
      setCreateState('idle')
      createFeedbackTimerRef.current = null
    }, 1900)
  }

  const handleSelectMethod = (method: PaymentMethod) => {
    if (createState === 'error') {
      clearCreateFeedbackTimer()
      setCreateState('idle')
    }
    setSelectedMethod(method)
    if (method === 'QRIS') {
      setSelectedChannel('QRIS')
    } else if (selectedChannel === 'QRIS') {
      setSelectedChannel('BCA')
    }
    setErrorMessage(null)
  }

  const handleCreateInstruction = async () => {
    if (!session || createState === 'loading' || createState === 'success') {
      return
    }
    clearCreateFeedbackTimer()
    if (remainingSeconds <= 0) {
      triggerCreateError(
        'Batas waktu kunci kursi sudah habis. Silakan pilih kursi ulang.',
      )
      return
    }
    setCreateState('loading')
    setErrorMessage(null)
    try {
      const res = await requestPaymentInstruction({
        session,
        paymentMethod: selectedMethod,
        channelCode: selectedChannel,
      })
      setCreateState('success')
      createFeedbackTimerRef.current = window.setTimeout(() => {
        setPayment(res.payment)
        setPaymentMode(res.mode)
        setCreateState('idle')
        createFeedbackTimerRef.current = null
      }, reduced ? 220 : 720)
    } catch (err) {
      triggerCreateError(
        err instanceof Error
          ? err.message
          : 'Gagal membuat instruksi pembayaran.',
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
                onClick={handleRequestBack}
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
                : 'Pilih QRIS atau Virtual Account.'}
            </p>
          </div>

          {payment?.status !== 'SETTLED' && (
            <div
              role="timer"
              aria-live="polite"
              className={`tabular flex items-center gap-3 border px-4 py-3 ${remainingSeconds <= 120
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
                className={`flex items-center gap-3 border px-4 py-3 text-xs font-bold uppercase tracking-[0.07em] ${active
                  ? 'border-[#ffc24a] bg-[#241d11] text-[#ffd55a]'
                  : done
                    ? 'border-[#4a3c22] bg-[#1b1812] text-[#f4efe4]'
                    : 'border-[#2a2317] bg-[#16130e] text-[#8c8270]'
                  }`}
              >
                <span
                  className={`inline-flex h-6 w-6 shrink-0 items-center justify-center text-[11px] font-extrabold ${active || done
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
                        Lunas · Kursi Booked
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
                      onClick={() => {
                        const cached = useTicketStore.getState().activeTicket
                        const hasCompleteCached =
                          cached &&
                          cached.bookingId === payment.booking_id &&
                          !isTicketIncomplete(cached)
                        if (session || !hasCompleteCached) {
                          setActiveTicket(
                            buildTicketFromPayment(session, payment),
                          )
                        }
                        if (onOpenTicket) {
                          onOpenTicket(payment.booking_id)
                        } else {
                          window.print()
                        }
                      }}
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
                        Menunggu Pembayaran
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
              </div>
            ) : (
              /* ==================== STEP 1: PILIH METODE PEMBAYARAN ==================== */
              <div className="space-y-5">
                {isSupabasePaymentMode() && !authUser && (
                  <div className="flex flex-wrap items-center justify-between gap-4 border border-[#ffc24a]/50 bg-[#1b1812] p-5">
                    <div>
                      <h2 className="font-display text-2xl font-extrabold uppercase text-[#f4efe4]">
                        Masuk Akun untuk Melanjutkan Pembayaran
                      </h2>
                      <p className="mt-1 text-xs text-[#c2b8a3]">
                        Silakan masuk ke akun Nontonin terlebih dahulu untuk
                        membuat kode QRIS atau nomor Virtual Account.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenLogin}
                      className={`${BTN_AMBER} inline-flex min-h-11 shrink-0 items-center px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em]`}
                    >
                      <span className="relative z-[1]">Masuk Akun</span>
                    </button>
                  </div>
                )}

                <div className="border border-[#332b1c] bg-[#1b1812] p-6 md:p-7">
                  <h2 className="font-display text-2xl font-extrabold uppercase text-[#f4efe4] md:text-3xl">
                    Pilih Metode Pembayaran
                  </h2>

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
                        <motion.button
                          key={item.method}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          whileTap={reduced ? undefined : { scale: 0.98 }}
                          onClick={() => handleSelectMethod(item.method)}
                          className={`relative flex flex-col items-start overflow-hidden rounded-xl border p-4 text-left transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffc24a] ${active
                            ? 'border-transparent text-[#ffd55a]'
                            : 'border-[#3b311f] bg-[#12100c] text-[#f4efe4] hover:border-[#6e5832] hover:bg-[#1a1610]'
                            }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="payment-method-highlight"
                              aria-hidden="true"
                              transition={
                                reduced
                                  ? { duration: 0.01 }
                                  : {
                                    type: 'spring',
                                    stiffness: 420,
                                    damping: 32,
                                    mass: 0.72,
                                  }
                              }
                              className="pointer-events-none absolute inset-0 rounded-xl border border-[#ffc24a] bg-gradient-to-b from-[#fff2b8]/16 via-[#ffc24a]/11 to-[#2a2110]/90 shadow-[inset_0_1px_0_rgba(255,246,196,0.36),0_10px_24px_rgba(0,0,0,0.32)]"
                            />
                          )}
                          <span className="relative z-[1] text-sm font-extrabold uppercase tracking-[0.06em]">
                            {item.title}
                          </span>
                          <span className="relative z-[1] mt-1 text-xs font-normal text-[#c2b8a3]">
                            {item.desc}
                          </span>
                        </motion.button>
                      )
                    })}
                  </div>

                  {/* Channel Details with Smooth Switch Animation */}
                  <AnimatePresence mode="wait" initial={false}>
                    {selectedMethod === 'QRIS' ? (
                      <motion.div
                        key="channel-qris"
                        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={
                          reduced
                            ? { opacity: 0, transition: { duration: 0.08 } }
                            : {
                              opacity: 0,
                              y: -6,
                              transition: { duration: 0.14, ease: EASE_EXIT },
                            }
                        }
                        transition={{
                          duration: reduced ? 0.08 : 0.22,
                          ease: EASE_OUT_EXPO,
                        }}
                        className="mt-5 rounded-xl border border-[#3b311f] bg-[#12100c] p-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-[#f4efe4]">
                              {PAYMENT_CHANNELS[0].label}
                            </div>
                            <p className="mt-1 text-xs text-[#c2b8a3]">
                              {PAYMENT_CHANNELS[0].subtitle}
                            </p>
                          </div>
                          <span className="tabular rounded border border-[#4a3c22] bg-[#1b1812] px-3 py-1 text-xs font-bold text-[#ffd55a]">
                            Admin {formatRupiah(PAYMENT_CHANNELS[0].adminFee)}
                          </span>
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="channel-va"
                        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={
                          reduced
                            ? { opacity: 0, transition: { duration: 0.08 } }
                            : {
                              opacity: 0,
                              y: -6,
                              transition: { duration: 0.14, ease: EASE_EXIT },
                            }
                        }
                        transition={{
                          duration: reduced ? 0.08 : 0.22,
                          ease: EASE_OUT_EXPO,
                        }}
                        className="mt-5"
                      >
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
                              <motion.button
                                key={bank.channelCode}
                                type="button"
                                role="radio"
                                aria-checked={active}
                                whileTap={reduced ? undefined : { scale: 0.97 }}
                                onClick={() => {
                                  if (createState === 'error') {
                                    clearCreateFeedbackTimer()
                                    setCreateState('idle')
                                  }
                                  setSelectedChannel(bank.channelCode)
                                  setErrorMessage(null)
                                }}
                                className={`relative flex items-center justify-between gap-3 overflow-hidden rounded-xl border p-3.5 text-left transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffc24a] ${active
                                  ? 'border-transparent text-[#ffd55a]'
                                  : 'border-[#3b311f] bg-[#12100c] text-[#f4efe4] hover:border-[#6e5832] hover:bg-[#1a1610]'
                                  }`}
                              >
                                {active && (
                                  <motion.span
                                    layoutId="payment-va-bank-highlight"
                                    aria-hidden="true"
                                    transition={
                                      reduced
                                        ? { duration: 0.01 }
                                        : {
                                          type: 'spring',
                                          stiffness: 430,
                                          damping: 33,
                                          mass: 0.7,
                                        }
                                    }
                                    className="pointer-events-none absolute inset-0 rounded-xl border border-[#ffc24a] bg-gradient-to-b from-[#fff2b8]/14 via-[#ffc24a]/10 to-[#2a2110]/90 shadow-[inset_0_1px_0_rgba(255,246,196,0.34)]"
                                  />
                                )}
                                <div className="relative z-[1] min-w-0">
                                  <div className="text-xs font-extrabold uppercase tracking-[0.06em]">
                                    {bank.label}
                                  </div>
                                  <div className="mt-0.5 truncate text-[11px] font-normal text-[#c2b8a3]">
                                    {bank.subtitle}
                                  </div>
                                </div>
                                <span className="relative z-[1] shrink-0 rounded border border-[#4a3c22] bg-[#12100c] px-2 py-0.5 text-[10px] font-extrabold text-[#ffc24a]">
                                  {bank.channelCode}
                                </span>
                              </motion.button>
                            )
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <AnimatePresence initial={false}>
                    {errorMessage && (
                      <motion.div
                        key="payment-create-error"
                        initial={
                          reduced
                            ? { opacity: 0 }
                            : { opacity: 0, height: 0, y: -4 }
                        }
                        animate={{ opacity: 1, height: 'auto', y: 0 }}
                        exit={
                          reduced
                            ? { opacity: 0 }
                            : { opacity: 0, height: 0, y: -4 }
                        }
                        transition={{
                          duration: reduced ? 0.08 : 0.22,
                          ease: EASE_OUT_EXPO,
                        }}
                        className="overflow-hidden"
                      >
                        <div
                          role="alert"
                          className="mt-4 rounded-xl border border-[#e0705c]/65 bg-[#361613]/85 px-4 py-3 text-xs text-[#ffd9d1]"
                        >
                          {errorMessage}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#2d2518] pt-5">
                    <div className="tabular">
                      <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#c2b8a3]">
                        Total Bayar
                      </div>
                      <div className="font-display text-3xl font-extrabold text-[#ffc24a]">
                        {formatRupiah(totalAmount)}
                      </div>
                    </div>

                    <motion.button
                      type="button"
                      aria-busy={createState === 'loading'}
                      disabled={
                        createState === 'loading' ||
                        createState === 'success' ||
                        (createState === 'idle' &&
                          (remainingSeconds <= 0 ||
                            (isSupabasePaymentMode() && !authUser)))
                      }
                      animate={createButtonShakeControls}
                      whileTap={
                        reduced || createState !== 'idle'
                          ? undefined
                          : { scale: 0.97 }
                      }
                      onClick={handleCreateInstruction}
                      className={`inline-flex min-h-12 min-w-[248px] items-center justify-center overflow-hidden rounded-xl px-7 py-3 text-xs font-bold uppercase tracking-[0.08em] transition-colors duration-300 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffc24a] ${createState === 'success'
                        ? 'bg-[#116943] text-[#f4efe4] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'
                        : createState === 'error'
                          ? 'bg-[#9e2a22] text-[#f4efe4] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] hover:bg-[#b53229]'
                          : createState === 'loading'
                            ? 'cursor-wait bg-[#e5a32b] text-[#0b0b0b] shadow-[inset_0_1px_0_rgba(255,255,255,0.36)]'
                            : 'bg-[#ffc24a] text-[#0b0b0b] shadow-[inset_0_1px_0_rgba(255,255,255,0.48)] hover:bg-[#ffd55a] active:bg-[#e5a32b] disabled:cursor-not-allowed disabled:bg-[#332b1c] disabled:text-[#8c8270] disabled:shadow-none disabled:hover:bg-[#332b1c]'
                        }`}
                    >
                      <AnimatePresence mode="wait" initial={false}>
                        {createState === 'loading' ? (
                          <motion.span
                            key="create-loading"
                            initial={
                              reduced ? { opacity: 0 } : { opacity: 0, y: 6 }
                            }
                            animate={{ opacity: 1, y: 0 }}
                            exit={
                              reduced ? { opacity: 0 } : { opacity: 0, y: -6 }
                            }
                            transition={{
                              duration: reduced ? 0.08 : 0.18,
                              ease: EASE_OUT_EXPO,
                            }}
                            className="inline-flex items-center gap-2"
                          >
                            <svg
                              aria-hidden="true"
                              width="16"
                              height="16"
                              viewBox="0 0 24 24"
                              fill="none"
                              className="animate-spin motion-reduce:animate-none"
                            >
                              <circle
                                cx="12"
                                cy="12"
                                r="9"
                                stroke="currentColor"
                                strokeOpacity="0.28"
                                strokeWidth="2.5"
                              />
                              <path
                                d="M21 12a9 9 0 0 0-9-9"
                                stroke="currentColor"
                                strokeWidth="2.5"
                                strokeLinecap="round"
                              />
                            </svg>
                            <span>Memproses...</span>
                          </motion.span>
                        ) : createState === 'success' ? (
                          <motion.span
                            key="create-success"
                            initial={
                              reduced
                                ? { opacity: 0 }
                                : { opacity: 0, scale: 0.92, y: 4 }
                            }
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={
                              reduced ? { opacity: 0 } : { opacity: 0, y: -4 }
                            }
                            transition={{
                              duration: reduced ? 0.08 : 0.24,
                              ease: EASE_OUT_EXPO,
                            }}
                            className="inline-flex items-center gap-2"
                          >
                            <svg
                              aria-hidden="true"
                              width="18"
                              height="18"
                              viewBox="0 0 24 24"
                              fill="none"
                            >
                              <motion.circle
                                cx="12"
                                cy="12"
                                r="9.5"
                                stroke="currentColor"
                                strokeOpacity="0.38"
                                strokeWidth="1.8"
                                initial={
                                  reduced
                                    ? { scale: 1 }
                                    : { scale: 0.75, opacity: 0 }
                                }
                                animate={{ scale: 1, opacity: 1 }}
                                transition={{
                                  duration: reduced ? 0.08 : 0.24,
                                  ease: EASE_OUT_EXPO,
                                }}
                              />
                              <motion.path
                                d="M7.5 12.5l3 3 6-6.5"
                                stroke="currentColor"
                                strokeWidth="2.4"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                initial={
                                  reduced
                                    ? { pathLength: 1 }
                                    : { pathLength: 0 }
                                }
                                animate={{ pathLength: 1 }}
                                transition={{
                                  duration: reduced ? 0.08 : 0.34,
                                  delay: reduced ? 0 : 0.08,
                                  ease: EASE_OUT_EXPO,
                                }}
                              />
                            </svg>
                            <span>
                              {selectedMethod === 'QRIS'
                                ? 'Kode QRIS Dibuat'
                                : 'Virtual Account Dibuat'}
                            </span>
                          </motion.span>
                        ) : createState === 'error' ? (
                          <motion.span
                            key="create-error"
                            initial={
                              reduced
                                ? { opacity: 0 }
                                : { opacity: 0, scale: 0.94, y: 4 }
                            }
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={
                              reduced ? { opacity: 0 } : { opacity: 0, y: -4 }
                            }
                            transition={{
                              duration: reduced ? 0.08 : 0.2,
                              ease: EASE_OUT_EXPO,
                            }}
                            className="inline-flex items-center gap-2"
                          >
                            <svg
                              aria-hidden="true"
                              width="18"
                              height="18"
                              viewBox="0 0 24 24"
                              fill="none"
                            >
                              <motion.circle
                                cx="12"
                                cy="12"
                                r="9.5"
                                stroke="currentColor"
                                strokeOpacity="0.38"
                                strokeWidth="1.8"
                                initial={
                                  reduced
                                    ? { scale: 1 }
                                    : { scale: 0.78, opacity: 0 }
                                }
                                animate={{ scale: 1, opacity: 1 }}
                                transition={{
                                  duration: reduced ? 0.08 : 0.22,
                                  ease: EASE_OUT_EXPO,
                                }}
                              />
                              <motion.path
                                d="M9 9l6 6"
                                stroke="currentColor"
                                strokeWidth="2.3"
                                strokeLinecap="round"
                                initial={
                                  reduced
                                    ? { pathLength: 1 }
                                    : { pathLength: 0 }
                                }
                                animate={{ pathLength: 1 }}
                                transition={{
                                  duration: reduced ? 0.08 : 0.22,
                                  ease: EASE_OUT_EXPO,
                                }}
                              />
                              <motion.path
                                d="M15 9l-6 6"
                                stroke="currentColor"
                                strokeWidth="2.3"
                                strokeLinecap="round"
                                initial={
                                  reduced
                                    ? { pathLength: 1 }
                                    : { pathLength: 0 }
                                }
                                animate={{ pathLength: 1 }}
                                transition={{
                                  duration: reduced ? 0.08 : 0.22,
                                  delay: reduced ? 0 : 0.08,
                                  ease: EASE_OUT_EXPO,
                                }}
                              />
                            </svg>
                            <span>Gagal Memproses</span>
                          </motion.span>
                        ) : (
                          <motion.span
                            key={`create-idle-${selectedMethod}-${selectedChannel}`}
                            initial={
                              reduced ? { opacity: 0 } : { opacity: 0, y: 4 }
                            }
                            animate={{ opacity: 1, y: 0 }}
                            exit={
                              reduced ? { opacity: 0 } : { opacity: 0, y: -4 }
                            }
                            transition={{
                              duration: reduced ? 0.08 : 0.16,
                              ease: EASE_OUT_EXPO,
                            }}
                          >
                            {selectedMethod === 'QRIS'
                              ? 'Buat Kode QRIS'
                              : `Buat Virtual Account ${selectedChannel}`}
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </motion.button>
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

      <ExitPaymentModal
        isOpen={confirmExitOpen}
        onCancel={() => setConfirmExitOpen(false)}
        onConfirmExit={handleConfirmExitPayment}
      />

      <PaymentTimeoutModal
        isOpen={timeoutModalOpen && payment?.status !== 'SETTLED'}
        onReturnToSeats={handleTimeoutReturnToSeats}
        onGoHome={() => {
          setTimeoutModalOpen(false)
          onGoHome()
        }}
      />

      <PaymentSuccessModal isOpen={successModalOpen} />
    </div>
  )
}
