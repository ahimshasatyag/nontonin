import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AnimatePresence,
  motion,
  useAnimationControls,
  useReducedMotion,
} from 'motion/react'
import { QRCodeSVG } from 'qrcode.react'
import { EASE_EXIT, EASE_OUT_EXPO } from '@/components/motion/Reveal'
import { BTN_AMBER, BTN_DARK, BTN_DARK_FILL } from '@/components/ui/buttonStyles'
import { formatRupiah } from '@/features/cinema-3d/data/localSeed'
import {
  fetchUserPaymentHistory,
  type UserPaymentHistoryItem,
} from '@/features/payment/services/paymentService'
import {
  buildTicketFromHistoryItem,
  useTicketStore,
} from '@/features/ticket/store/useTicketStore'
import { BOOKMARK_UPDATED_EVENT, readBookmarkedIds } from '@/lib/bookmarks'
import { getTmdbImageUrl } from '@/lib/tmdb'
import { useAuthStore } from '@/stores/useAuthStore'
import type { PaymentStatus } from '@/types/payment'

type AccountTab = 'profil' | 'tiket' | 'riwayat'
type HistoryFilter = 'ALL' | 'SETTLED' | 'PENDING' | 'OTHER'
type SaveButtonState = 'idle' | 'loading' | 'success' | 'error'

interface AccountPageProps {
  onOpenLogin: () => void
  onGoHome: () => void
  onOpenPaymentByBookingId: (bookingId: string) => void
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
  }).format(d)
}

function getPaymentStatusBadge(status: PaymentStatus): {
  label: string
  className: string
} {
  switch (status) {
    case 'SETTLED':
      return {
        label: 'Lunas',
        className: 'border-[#ffc24a] bg-[#ffc24a] text-[#0b0b0b]',
      }
    case 'PENDING':
      return {
        label: 'Menunggu Bayar',
        className: 'border-[#ffc24a]/60 bg-[#2a2110] text-[#ffd55a]',
      }
    case 'REFUND_REQUIRED':
      return {
        label: 'Perlu Refund',
        className: 'border-red-400/50 bg-red-950/40 text-red-200',
      }
    case 'EXPIRED':
      return {
        label: 'Kedaluwarsa',
        className: 'border-[#3b311f] bg-[#12100c] text-[#9c917d]',
      }
    case 'CANCELLED':
      return {
        label: 'Dibatalkan',
        className: 'border-[#3b311f] bg-[#12100c] text-[#9c917d]',
      }
    case 'FAILED':
      return {
        label: 'Gagal',
        className: 'border-red-400/50 bg-red-950/40 text-red-200',
      }
  }
}

export function AccountPage({
  onOpenLogin,
  onGoHome,
  onOpenPaymentByBookingId,
}: AccountPageProps) {
  const reduced = Boolean(useReducedMotion())
  const authUser = useAuthStore((s) => s.user)
  const setActiveTicket = useTicketStore((s) => s.setActiveTicket)
  const updateDisplayName = useAuthStore((s) => s.updateDisplayName)
  const signOut = useAuthStore((s) => s.signOut)

  const [activeTab, setActiveTab] = useState<AccountTab>('profil')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [hoveredSidebarItem, setHoveredSidebarItem] = useState<
    AccountTab | 'logout' | null
  >(null)
  const [tooltipItem, setTooltipItem] = useState<
    AccountTab | 'logout' | 'profile' | 'toggle' | null
  >(null)
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('ALL')

  const [displayNameInput, setDisplayNameInput] = useState(
    authUser?.displayName ?? '',
  )
  const [saveState, setSaveState] = useState<SaveButtonState>('idle')
  const [saveFeedbackMessage, setSaveFeedbackMessage] = useState<string | null>(
    null,
  )
  const saveButtonShakeControls = useAnimationControls()
  const saveTimerRef = useRef<number | null>(null)
  const [isSigningOut, setIsSigningOut] = useState(false)

  const [bookmarkCount, setBookmarkCount] = useState<number>(
    () => readBookmarkedIds(authUser?.id).length,
  )
  const [history, setHistory] = useState<UserPaymentHistoryItem[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState<string | null>(null)

  const clearSaveTimer = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    setDisplayNameInput(authUser?.displayName ?? '')
  }, [authUser?.displayName, authUser?.id])

  useEffect(() => {
    clearSaveTimer()
    setSaveState('idle')
    setSaveFeedbackMessage(null)
    return () => {
      clearSaveTimer()
    }
  }, [authUser?.id, clearSaveTimer])

  useEffect(() => {
    const syncBookmarks = () =>
      setBookmarkCount(readBookmarkedIds(authUser?.id).length)
    syncBookmarks()
    window.addEventListener(BOOKMARK_UPDATED_EVENT, syncBookmarks)
    window.addEventListener('storage', syncBookmarks)
    return () => {
      window.removeEventListener(BOOKMARK_UPDATED_EVENT, syncBookmarks)
      window.removeEventListener('storage', syncBookmarks)
    }
  }, [authUser?.id])

  const loadHistory = useCallback(async () => {
    if (!authUser || authUser.source !== 'supabase') {
      setHistory([])
      setHistoryError(null)
      setHistoryLoading(false)
      return
    }
    setHistoryLoading(true)
    setHistoryError(null)
    try {
      const items = await fetchUserPaymentHistory()
      setHistory(items)
    } catch (err) {
      setHistoryError(
        err instanceof Error
          ? err.message
          : 'Gagal memuat riwayat transaksi dari Supabase.',
      )
    } finally {
      setHistoryLoading(false)
    }
  }, [authUser])

  useEffect(() => {
    void loadHistory()
  }, [loadHistory])

  const activeTickets = useMemo(
    () => history.filter((item) => item.status === 'SETTLED'),
    [history],
  )

  const filteredHistory = useMemo(() => {
    if (historyFilter === 'ALL') return history
    if (historyFilter === 'SETTLED') {
      return history.filter((item) => item.status === 'SETTLED')
    }
    if (historyFilter === 'PENDING') {
      return history.filter((item) => item.status === 'PENDING')
    }
    return history.filter(
      (item) => item.status !== 'SETTLED' && item.status !== 'PENDING',
    )
  }, [history, historyFilter])

  const triggerSaveError = (message: string) => {
    clearSaveTimer()
    setSaveFeedbackMessage(message)
    setSaveState('error')
    if (!reduced) {
      void saveButtonShakeControls.start({
        x: [0, -6, 6, -4, 4, 0],
        transition: { duration: 0.36, ease: EASE_OUT_EXPO },
      })
    }
    saveTimerRef.current = window.setTimeout(() => {
      setSaveState('idle')
      saveTimerRef.current = null
    }, 2000)
  }

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!authUser || saveState === 'loading' || saveState === 'success') return
    clearSaveTimer()
    setSaveFeedbackMessage(null)

    const trimmed = displayNameInput.trim()
    if (trimmed.length < 2) {
      triggerSaveError('Nama tampilan minimal 2 karakter.')
      return
    }

    setSaveState('loading')
    try {
      await updateDisplayName(trimmed)
      setSaveFeedbackMessage('Nama tampilan akun berhasil diperbarui.')
      setSaveState('success')
      saveTimerRef.current = window.setTimeout(() => {
        setSaveState('idle')
        saveTimerRef.current = null
      }, reduced ? 900 : 1800)
    } catch (err) {
      triggerSaveError(
        err instanceof Error ? err.message : 'Gagal memperbarui profil akun.',
      )
    }
  }

  const handleLogout = async () => {
    if (isSigningOut) return
    setIsSigningOut(true)
    try {
      await signOut()
    } finally {
      setIsSigningOut(false)
    }
  }

  const userInitial = authUser
    ? (authUser.displayName || authUser.email).trim().charAt(0).toUpperCase() ||
    'N'
    : 'N'

  if (!authUser) {
    return (
      <div className="min-h-screen bg-[#12100c] pt-[74px] text-[#f4efe4] md:pt-[84px]">
        <section className="mx-auto max-w-[920px] px-5 py-12 md:px-10">
          <div className="border border-[#332b1c] bg-[#1b1812] p-8">
            <h1 className="font-display text-4xl font-extrabold uppercase text-[#f4efe4]">
              Akun Nontonin
            </h1>
            <p className="mt-3 max-w-[56ch] text-sm leading-relaxed text-[#c2b8a3]">
              Masuk untuk mengelola profil, membuka E-Ticket aktif, serta
              memantau riwayat pembayaran tiket bioskopmu.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onOpenLogin}
                className={`${BTN_AMBER} inline-flex min-h-11 items-center px-6 py-2.5 text-xs font-bold uppercase tracking-[0.08em]`}
              >
                <span className="relative z-[1]">Masuk Akun</span>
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
        </section>
      </div>
    )
  }

  const navItems: Array<{
    key: AccountTab
    label: string
    count?: number
    icon: React.ReactNode
  }> = [
      {
        key: 'profil',
        label: 'Profil',
        icon: (
          <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="12" cy="8" r="4" />
            <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
          </svg>
        ),
      },
      {
        key: 'tiket',
        label: 'Tiket',
        count: activeTickets.length,
        icon: (
          <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
            <path d="M13 5v2M13 11v2M13 17v2" />
          </svg>
        ),
      },
      {
        key: 'riwayat',
        label: 'Riwayat',
        count: history.length,
        icon: (
          <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </svg>
        ),
      },
    ]

  return (
    <div className="min-h-screen bg-[#12100c] pt-[74px] text-[#f4efe4] md:pt-[84px]">
      <section
        aria-labelledby="account-page-heading"
        className="mx-auto max-w-[1380px] px-5 py-8 md:px-10 md:py-12"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          {/* ==================== LEFT SIDEBAR ==================== */}
          <aside
            aria-label="Navigasi akun"
            className={`relative z-20 w-full rounded-2xl border border-[#fff6c4]/18 bg-[#18140e]/76 shadow-[0_22px_54px_rgba(0,0,0,0.52),0_0_0_1px_rgba(255,194,74,0.08),inset_0_1.5px_0_rgba(255,246,196,0.24),inset_0_-1px_0_rgba(255,194,74,0.1)] backdrop-blur-2xl backdrop-saturate-150 transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none lg:sticky lg:top-[96px] lg:shrink-0 ${sidebarCollapsed ? 'lg:w-[76px]' : 'lg:w-[276px]'
              }`}
          >
            {/* Clipped liquid glass specular sheen */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
            >
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'radial-gradient(ellipse 85% 38% at 50% 0%, rgba(255, 224, 130, 0.14) 0%, rgba(255, 194, 74, 0.03) 48%, rgba(255, 194, 74, 0) 80%), linear-gradient(155deg, rgba(255, 246, 196, 0.09) 0%, rgba(255, 246, 196, 0.015) 36%, rgba(0, 0, 0, 0.16) 100%)',
                }}
              />
            </div>

            {/* Desktop Open / Close Sidebar Toggle Button */}
            <div
              className="absolute -right-3.5 top-6 z-30 hidden lg:block"
              onMouseEnter={() => setTooltipItem('toggle')}
              onMouseLeave={() =>
                setTooltipItem((prev) => (prev === 'toggle' ? null : prev))
              }
            >
              <motion.button
                type="button"
                aria-label={
                  sidebarCollapsed ? 'Buka sidebar akun' : 'Tutup sidebar akun'
                }
                aria-expanded={!sidebarCollapsed}
                onClick={() => {
                  setSidebarCollapsed((prev) => !prev)
                  setTooltipItem(null)
                }}
                onFocus={() => setTooltipItem('toggle')}
                onBlur={() =>
                  setTooltipItem((prev) => (prev === 'toggle' ? null : prev))
                }
                whileTap={reduced ? undefined : { scale: 0.9 }}
                className="relative inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#fff6c4]/28 bg-[#1a150e]/92 text-[#ffd55a] shadow-[0_8px_22px_rgba(0,0,0,0.58),inset_0_1px_0_rgba(255,246,196,0.36)] backdrop-blur-xl transition-colors duration-200 hover:border-[#ffc24a] hover:bg-[#2a2112] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffc24a] before:absolute before:-inset-1.5 before:content-['']"
              >
                <motion.svg
                  aria-hidden="true"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  animate={{ rotate: sidebarCollapsed ? 180 : 0 }}
                  transition={{
                    duration: reduced ? 0.01 : 0.28,
                    ease: EASE_OUT_EXPO,
                  }}
                >
                  <polyline points="15 18 9 12 15 6" />
                </motion.svg>
              </motion.button>

              <AnimatePresence>
                {tooltipItem === 'toggle' && (
                  <motion.div
                    role="tooltip"
                    initial={
                      reduced
                        ? { opacity: 0 }
                        : { opacity: 0, x: -6, scale: 0.94 }
                    }
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    exit={
                      reduced
                        ? { opacity: 0, transition: { duration: 0.08 } }
                        : {
                          opacity: 0,
                          x: -4,
                          scale: 0.96,
                          transition: { duration: 0.14, ease: EASE_EXIT },
                        }
                    }
                    transition={{
                      duration: reduced ? 0.08 : 0.18,
                      ease: EASE_OUT_EXPO,
                    }}
                    className="pointer-events-none absolute left-[calc(100%+10px)] top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded-xl border border-[#fff6c4]/24 bg-[#18140e]/92 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.07em] text-[#f4efe4] shadow-[0_14px_34px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,246,196,0.34)] backdrop-blur-xl"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute -left-1.5 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rotate-45 border-b border-l border-[#fff6c4]/24 bg-[#18140e]/95"
                    />
                    <span className="relative z-[1]">
                      {sidebarCollapsed ? 'Buka Sidebar' : 'Tutup Sidebar'}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* User Identity Header */}
            <div
              className={`relative z-[1] flex items-center justify-between gap-3 border-b border-[#fff6c4]/12 px-4 py-3.5 transition-[padding] duration-300 lg:justify-start lg:gap-3.5 lg:p-5 ${sidebarCollapsed ? 'lg:justify-center lg:px-3 lg:py-4' : ''
                }`}
              onMouseEnter={() => {
                if (sidebarCollapsed) setTooltipItem('profile')
              }}
              onMouseLeave={() =>
                setTooltipItem((prev) => (prev === 'profile' ? null : prev))
              }
            >
              <div className="flex min-w-0 items-center gap-3 lg:gap-3.5">
                <span
                  aria-hidden="true"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#ffc24a]/65 bg-[#12100c]/85 font-display text-xl font-extrabold uppercase text-[#ffd55a] shadow-[inset_0_1px_0_rgba(255,246,196,0.28)] lg:h-12 lg:w-12 lg:text-2xl"
                >
                  {userInitial}
                </span>
                <div
                  className={`min-w-0 ${sidebarCollapsed ? 'lg:hidden' : ''}`}
                >
                  <h1
                    id="account-page-heading"
                    className="truncate font-display text-xl font-extrabold uppercase leading-tight text-[#f4efe4] sm:text-2xl"
                  >
                    {authUser.displayName}
                  </h1>
                  <p className="truncate text-xs text-[#c2b8a3]">
                    {authUser.email}
                  </p>
                </div>
              </div>

              {/* Mobile Compact Logout Pill inside Header */}
              <motion.button
                type="button"
                disabled={isSigningOut}
                aria-label={isSigningOut ? 'Keluar...' : 'Logout'}
                onClick={() => void handleLogout()}
                whileTap={reduced ? undefined : { scale: 0.94 }}
                className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-red-300/24 bg-gradient-to-b from-red-400/18 to-red-500/8 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#f2bfb3] shadow-[inset_0_1px_0_rgba(255,214,205,0.24)] backdrop-blur-md transition-colors duration-200 hover:border-red-300/45 hover:text-[#ffd8cf] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 disabled:opacity-50 lg:hidden"
              >
                <svg
                  aria-hidden="true"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                >
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                <span>{isSigningOut ? 'Keluar' : 'Logout'}</span>
              </motion.button>

              {/* Floating profile tooltip when sidebar is collapsed */}
              <AnimatePresence>
                {sidebarCollapsed && tooltipItem === 'profile' && (
                  <motion.div
                    role="tooltip"
                    initial={
                      reduced
                        ? { opacity: 0 }
                        : { opacity: 0, x: -8, scale: 0.94 }
                    }
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    exit={
                      reduced
                        ? { opacity: 0, transition: { duration: 0.08 } }
                        : {
                          opacity: 0,
                          x: -5,
                          scale: 0.96,
                          transition: { duration: 0.14, ease: EASE_EXIT },
                        }
                    }
                    transition={{
                      duration: reduced ? 0.08 : 0.18,
                      ease: EASE_OUT_EXPO,
                    }}
                    className="pointer-events-none absolute left-[calc(100%+14px)] top-1/2 z-50 hidden -translate-y-1/2 whitespace-nowrap rounded-xl border border-[#fff6c4]/24 bg-[#18140e]/92 px-3.5 py-2 shadow-[0_14px_34px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,246,196,0.34)] backdrop-blur-xl lg:block"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute -left-1.5 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rotate-45 border-b border-l border-[#fff6c4]/24 bg-[#18140e]/95"
                    />
                    <div className="relative z-[1] font-display text-base font-extrabold uppercase leading-tight text-[#f4efe4]">
                      {authUser.displayName}
                    </div>
                    <div className="relative z-[1] text-[11px] text-[#c2b8a3]">
                      {authUser.email}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Sidebar Tabs + Logout with gliding liquid glass */}
            {(() => {
              const activeGlassKey: AccountTab | 'logout' =
                hoveredSidebarItem ?? activeTab
              const sidebarSpring = reduced
                ? { duration: 0.01 }
                : {
                  type: 'spring' as const,
                  stiffness: 410,
                  damping: 32,
                  mass: 0.72,
                }

              return (
                <div
                  className="relative z-[1]"
                  onMouseLeave={() => {
                    setHoveredSidebarItem(null)
                    setTooltipItem(null)
                  }}
                >
                  <div className="p-2.5">
                    <div
                      className={`mb-1.5 hidden px-2.5 text-[10px] font-bold uppercase tracking-[0.09em] text-[#8f8674] ${sidebarCollapsed ? 'lg:hidden' : 'lg:block'
                        }`}
                    >
                      Menu Akun
                    </div>
                    <div
                      role="tablist"
                      aria-label="Bagian akun"
                      className="grid grid-cols-3 gap-1 rounded-xl border border-[#fff6c4]/10 bg-[#0e0c09]/70 p-1 shadow-[inset_0_1px_2px_rgba(0,0,0,0.55)] lg:flex lg:flex-col lg:gap-1 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none"
                    >
                      {navItems.map((item) => {
                        const isActive = activeTab === item.key
                        const isGlassTarget = activeGlassKey === item.key

                        return (
                          <motion.button
                            key={item.key}
                            id={`account-tab-${item.key}`}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            aria-controls={`account-panel-${item.key}`}
                            aria-label={item.label}
                            onClick={() => {
                              setActiveTab(item.key)
                              setHoveredSidebarItem(null)
                            }}
                            onMouseEnter={() => {
                              setHoveredSidebarItem(item.key)
                              setTooltipItem(item.key)
                            }}
                            onFocus={() => {
                              setHoveredSidebarItem(item.key)
                              setTooltipItem(item.key)
                            }}
                            onBlur={() =>
                              setTooltipItem((prev) =>
                                prev === item.key ? null : prev,
                              )
                            }
                            whileTap={reduced ? undefined : { scale: 0.97 }}
                            className={`relative flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-1.5 py-2 text-[11px] font-bold uppercase tracking-[0.06em] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#ffc24a] sm:gap-2 sm:px-3 sm:text-xs lg:rounded-xl lg:tracking-[0.07em] ${sidebarCollapsed
                              ? 'lg:justify-center lg:px-0'
                              : 'lg:justify-between'
                              } ${isActive || isGlassTarget
                                ? 'text-[#ffd55a]'
                                : 'text-[#c2b8a3]'
                              }`}
                          >
                            {isGlassTarget && (
                              <motion.span
                                layoutId="account-sidebar-liquid-glass"
                                aria-hidden="true"
                                transition={sidebarSpring}
                                className="pointer-events-none absolute inset-0 rounded-lg border border-[#fff2b8]/28 bg-gradient-to-b from-[#fff2b8]/18 via-[#ffc24a]/11 to-[#ffc24a]/5 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,246,196,0.42),inset_0_-1px_0_rgba(255,194,74,0.14),0_8px_22px_rgba(0,0,0,0.34)] lg:rounded-xl"
                              />
                            )}
                            {isActive && (
                              <motion.span
                                layoutId="account-sidebar-active-bar"
                                aria-hidden="true"
                                transition={sidebarSpring}
                                className="pointer-events-none absolute bottom-2 left-0 top-2 z-[1] hidden w-[3px] rounded-full bg-[#ffc24a] shadow-[0_0_10px_rgba(255,194,74,0.7)] lg:block"
                              />
                            )}
                            <span className="relative z-[1] inline-flex items-center gap-1.5 sm:gap-2.5">
                              <span
                                className={`shrink-0 transition-colors duration-200 ${isActive || isGlassTarget
                                  ? 'text-[#ffc24a]'
                                  : 'text-[#9c917d]'
                                  }`}
                              >
                                {item.icon}
                              </span>
                              <span
                                className={
                                  sidebarCollapsed ? 'lg:hidden' : undefined
                                }
                              >
                                {item.label}
                              </span>
                            </span>
                            {typeof item.count === 'number' && (
                              <span
                                className={`tabular relative z-[1] inline-flex min-w-[20px] items-center justify-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold leading-none transition-colors duration-200 lg:px-2 ${sidebarCollapsed
                                  ? 'lg:hidden'
                                  : 'lg:inline-flex'
                                  } ${isActive || isGlassTarget
                                    ? 'border-[#ffc24a]/60 bg-[#12100c]/80 text-[#ffc24a]'
                                    : 'border-[#fff6c4]/16 bg-[#12100c]/70 text-[#c2b8a3]'
                                  }`}
                              >
                                {item.count}
                              </span>
                            )}

                            {/* Floating liquid glass tooltip when collapsed */}
                            <AnimatePresence>
                              {sidebarCollapsed && tooltipItem === item.key && (
                                <motion.span
                                  role="tooltip"
                                  initial={
                                    reduced
                                      ? { opacity: 0 }
                                      : { opacity: 0, x: -8, scale: 0.94 }
                                  }
                                  animate={{ opacity: 1, x: 0, scale: 1 }}
                                  exit={
                                    reduced
                                      ? {
                                        opacity: 0,
                                        transition: { duration: 0.08 },
                                      }
                                      : {
                                        opacity: 0,
                                        x: -5,
                                        scale: 0.96,
                                        transition: {
                                          duration: 0.14,
                                          ease: EASE_EXIT,
                                        },
                                      }
                                  }
                                  transition={{
                                    duration: reduced ? 0.08 : 0.18,
                                    ease: EASE_OUT_EXPO,
                                  }}
                                  className="pointer-events-none absolute left-[calc(100%+14px)] top-1/2 z-50 hidden -translate-y-1/2 items-center gap-2 whitespace-nowrap rounded-xl border border-[#fff6c4]/24 bg-[#18140e]/92 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.07em] text-[#ffd55a] shadow-[0_14px_34px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,246,196,0.34)] backdrop-blur-xl lg:inline-flex"
                                >
                                  <span
                                    aria-hidden="true"
                                    className="absolute -left-1.5 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rotate-45 border-b border-l border-[#fff6c4]/24 bg-[#18140e]/95"
                                  />
                                  <span className="relative z-[1]">
                                    {item.label}
                                  </span>
                                  {typeof item.count === 'number' && (
                                    <span className="tabular relative z-[1] rounded-md border border-[#ffc24a]/55 bg-[#12100c]/85 px-1.5 py-0.5 text-[10px] font-bold text-[#ffd55a]">
                                      {item.count}
                                    </span>
                                  )}
                                </motion.span>
                              )}
                            </AnimatePresence>
                          </motion.button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Desktop Sidebar Logout Action (mobile uses compact header pill) */}
                  <div className="hidden border-t border-[#fff6c4]/12 p-2.5 lg:block">
                    <motion.button
                      type="button"
                      disabled={isSigningOut}
                      aria-label={isSigningOut ? 'Keluar...' : 'Logout'}
                      onClick={() => void handleLogout()}
                      onMouseEnter={() => {
                        setHoveredSidebarItem('logout')
                        setTooltipItem('logout')
                      }}
                      onFocus={() => {
                        setHoveredSidebarItem('logout')
                        setTooltipItem('logout')
                      }}
                      onBlur={() =>
                        setTooltipItem((prev) =>
                          prev === 'logout' ? null : prev,
                        )
                      }
                      whileTap={reduced ? undefined : { scale: 0.97 }}
                      className={`relative flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold uppercase tracking-[0.07em] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-red-400 disabled:opacity-50 ${sidebarCollapsed
                        ? 'lg:justify-center lg:px-0'
                        : ''
                        } ${activeGlassKey === 'logout'
                          ? 'text-[#ffd8cf]'
                          : 'text-[#e8b4a8]'
                        }`}
                    >
                      {activeGlassKey === 'logout' && (
                        <motion.span
                          layoutId="account-sidebar-liquid-glass"
                          aria-hidden="true"
                          transition={sidebarSpring}
                          className="pointer-events-none absolute inset-0 rounded-xl border border-red-300/30 bg-gradient-to-b from-red-400/22 via-red-500/12 to-red-500/5 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,214,205,0.34),inset_0_-1px_0_rgba(248,113,113,0.14),0_8px_22px_rgba(0,0,0,0.34)]"
                        />
                      )}
                      <span className="relative z-[1] inline-flex items-center gap-2.5">
                        <svg
                          aria-hidden="true"
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                          <polyline points="16 17 21 12 16 7" />
                          <line x1="21" y1="12" x2="9" y2="12" />
                        </svg>
                        <span
                          className={sidebarCollapsed ? 'lg:hidden' : undefined}
                        >
                          {isSigningOut ? 'Keluar...' : 'Logout'}
                        </span>
                      </span>

                      {/* Floating logout tooltip when collapsed */}
                      <AnimatePresence>
                        {sidebarCollapsed && tooltipItem === 'logout' && (
                          <motion.span
                            role="tooltip"
                            initial={
                              reduced
                                ? { opacity: 0 }
                                : { opacity: 0, x: -8, scale: 0.94 }
                            }
                            animate={{ opacity: 1, x: 0, scale: 1 }}
                            exit={
                              reduced
                                ? { opacity: 0, transition: { duration: 0.08 } }
                                : {
                                  opacity: 0,
                                  x: -5,
                                  scale: 0.96,
                                  transition: {
                                    duration: 0.14,
                                    ease: EASE_EXIT,
                                  },
                                }
                            }
                            transition={{
                              duration: reduced ? 0.08 : 0.18,
                              ease: EASE_OUT_EXPO,
                            }}
                            className="pointer-events-none absolute left-[calc(100%+14px)] top-1/2 z-50 hidden -translate-y-1/2 items-center whitespace-nowrap rounded-xl border border-red-300/30 bg-[#1e1311]/94 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.07em] text-[#ffd8cf] shadow-[0_14px_34px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,214,205,0.3)] backdrop-blur-xl lg:inline-flex"
                          >
                            <span
                              aria-hidden="true"
                              className="absolute -left-1.5 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rotate-45 border-b border-l border-red-300/30 bg-[#1e1311]/95"
                            />
                            <span className="relative z-[1]">
                              {isSigningOut ? 'Keluar...' : 'Logout'}
                            </span>
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </motion.button>
                  </div>
                </div>
              )
            })()}
          </aside>

          {/* ==================== RIGHT DETAIL PANEL ==================== */}
          <div className="min-w-0 flex-1">
            <AnimatePresence mode="wait" initial={false}>
              {activeTab === 'profil' && (
                <motion.div
                  key="panel-profil"
                  id="account-panel-profil"
                  role="tabpanel"
                  aria-labelledby="account-tab-profil"
                  initial={reduced ? { opacity: 1 } : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={
                    reduced
                      ? { opacity: 0, transition: { duration: 0.06 } }
                      : {
                        opacity: 0,
                        y: -6,
                        transition: { duration: 0.14, ease: EASE_EXIT },
                      }
                  }
                  transition={{
                    duration: reduced ? 0.08 : 0.24,
                    ease: EASE_OUT_EXPO,
                  }}
                  className="border border-[#332b1c] bg-[#1b1812] p-6 md:p-8"
                >
                  <div className="border-b border-[#2d2518] pb-5">
                    <h2 className="font-display text-3xl font-extrabold uppercase leading-none text-[#f4efe4] md:text-4xl">
                      Detail Profil
                    </h2>
                    <p className="mt-2 text-sm text-[#c2b8a3]">
                      Kelola identitas
                      dan E-Ticket bioskopmu.
                    </p>
                  </div>

                  {/* Real Account Summary */}
                  <dl className="mt-6 grid grid-cols-1 gap-3 border-b border-[#2d2518] pb-6 sm:grid-cols-3">
                    <div className="border border-[#2d2518] bg-[#12100c] p-4">
                      <dt className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#c2b8a3]">
                        Status Akun
                      </dt>
                      <dd className="mt-1.5 inline-flex items-center gap-2 text-sm font-bold text-emerald-400">
                        <span
                          aria-hidden="true"
                          className="h-2 w-2 rounded-full bg-emerald-400"
                        />
                        <span>Aktif</span>
                      </dd>
                    </div>
                    <div className="border border-[#2d2518] bg-[#12100c] p-4">
                      <dt className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#c2b8a3]">
                        Tiket
                      </dt>
                      <dd className="tabular mt-1.5 font-display text-2xl font-extrabold leading-none text-[#f4efe4]">
                        {activeTickets.length} Tiket
                      </dd>
                    </div>
                    <div className="border border-[#2d2518] bg-[#12100c] p-4">
                      <dt className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#c2b8a3]">
                        Bookmark
                      </dt>
                      <dd className="tabular mt-1.5 font-display text-2xl font-extrabold leading-none text-[#f4efe4]">
                        {bookmarkCount} Film
                      </dd>
                    </div>
                  </dl>

                  <form
                    onSubmit={handleSaveProfile}
                    className="mt-6 max-w-xl space-y-4"
                  >
                    <div>
                      <label
                        htmlFor="account-display-name"
                        className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#e5a32b]"
                      >
                        Nama Tampilan
                      </label>
                      <input
                        id="account-display-name"
                        type="text"
                        required
                        value={displayNameInput}
                        onChange={(e) => {
                          setDisplayNameInput(e.target.value)
                          if (saveState === 'error' || saveState === 'success') {
                            clearSaveTimer()
                            setSaveState('idle')
                            setSaveFeedbackMessage(null)
                          }
                        }}
                        placeholder="Nama tampilan kamu"
                        className="mt-1.5 min-h-11 w-full border border-[#4a3c22] bg-[#12100c] px-3.5 text-sm text-[#f4efe4] placeholder:text-[#8f8674] focus:border-[#ffc24a] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="account-email-readonly"
                        className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#c2b8a3]"
                      >
                        Email Akun
                      </label>
                      <input
                        id="account-email-readonly"
                        type="email"
                        readOnly
                        value={authUser.email}
                        className="mt-1.5 min-h-11 w-full cursor-not-allowed border border-[#2d2518] bg-[#14110d] px-3.5 text-sm text-[#9c917d]"
                      />
                    </div>

                    {saveFeedbackMessage && (
                      <span
                        role={saveState === 'error' ? 'alert' : 'status'}
                        aria-live="polite"
                        className="sr-only"
                      >
                        {saveFeedbackMessage}
                      </span>
                    )}

                    <div className="pt-1">
                      <motion.button
                        type="submit"
                        aria-busy={saveState === 'loading'}
                        disabled={
                          saveState === 'loading' ||
                          saveState === 'success' ||
                          (saveState === 'idle' &&
                            displayNameInput.trim() === authUser.displayName)
                        }
                        animate={saveButtonShakeControls}
                        className={`inline-flex min-h-12 min-w-[216px] items-center justify-center overflow-hidden rounded-xl px-6 text-xs font-bold uppercase tracking-[0.08em] transition-colors duration-300 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffc24a] ${
                          saveState === 'success'
                            ? 'bg-[#116943] text-[#f4efe4] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'
                            : saveState === 'error'
                              ? 'bg-[#9e2a22] text-[#f4efe4] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] hover:bg-[#b53229]'
                              : saveState === 'loading'
                                ? 'cursor-wait bg-[#e5a32b] text-[#0b0b0b] shadow-[inset_0_1px_0_rgba(255,255,255,0.36)]'
                                : 'bg-[#ffc24a] text-[#0b0b0b] shadow-[inset_0_1px_0_rgba(255,255,255,0.48)] hover:bg-[#ffd55a] active:bg-[#e5a32b] disabled:cursor-not-allowed disabled:bg-[#332b1c] disabled:text-[#8c8270] disabled:shadow-none disabled:hover:bg-[#332b1c]'
                        }`}
                      >
                        <AnimatePresence mode="wait" initial={false}>
                          {saveState === 'loading' ? (
                            <motion.span
                              key="save-loading"
                              initial={
                                reduced
                                  ? { opacity: 0 }
                                  : { opacity: 0, y: 6 }
                              }
                              animate={{ opacity: 1, y: 0 }}
                              exit={
                                reduced
                                  ? { opacity: 0 }
                                  : { opacity: 0, y: -6 }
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
                          ) : saveState === 'success' ? (
                            <motion.span
                              key="save-success"
                              initial={
                                reduced
                                  ? { opacity: 0 }
                                  : { opacity: 0, scale: 0.92, y: 4 }
                              }
                              animate={{ opacity: 1, scale: 1, y: 0 }}
                              exit={
                                reduced
                                  ? { opacity: 0 }
                                  : { opacity: 0, y: -4 }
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
                              <span>Berhasil Disimpan</span>
                            </motion.span>
                          ) : saveState === 'error' ? (
                            <motion.span
                              key="save-error"
                              initial={
                                reduced
                                  ? { opacity: 0 }
                                  : { opacity: 0, scale: 0.94, y: 4 }
                              }
                              animate={{ opacity: 1, scale: 1, y: 0 }}
                              exit={
                                reduced
                                  ? { opacity: 0 }
                                  : { opacity: 0, y: -4 }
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
                              <span>Gagal Menyimpan</span>
                            </motion.span>
                          ) : (
                            <motion.span
                              key="save-idle"
                              initial={
                                reduced
                                  ? { opacity: 0 }
                                  : { opacity: 0, y: 4 }
                              }
                              animate={{ opacity: 1, y: 0 }}
                              exit={
                                reduced
                                  ? { opacity: 0 }
                                  : { opacity: 0, y: -4 }
                              }
                              transition={{
                                duration: reduced ? 0.08 : 0.18,
                                ease: EASE_OUT_EXPO,
                              }}
                            >
                              Simpan Perubahan
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </motion.button>
                    </div>
                  </form>
                </motion.div>
              )}

              {activeTab === 'tiket' && (
                <motion.div
                  key="panel-tiket"
                  id="account-panel-tiket"
                  role="tabpanel"
                  aria-labelledby="account-tab-tiket"
                  initial={reduced ? { opacity: 1 } : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={
                    reduced
                      ? { opacity: 0, transition: { duration: 0.06 } }
                      : {
                        opacity: 0,
                        y: -6,
                        transition: { duration: 0.14, ease: EASE_EXIT },
                      }
                  }
                  transition={{
                    duration: reduced ? 0.08 : 0.24,
                    ease: EASE_OUT_EXPO,
                  }}
                  className="border border-[#332b1c] bg-[#1b1812] p-6 md:p-8"
                >
                  <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#2d2518] pb-5">
                    <div>
                      <h2 className="font-display text-3xl font-extrabold uppercase leading-none text-[#f4efe4] md:text-4xl">
                        Tiket Aktif
                      </h2>
                      <p className="mt-2 text-sm text-[#c2b8a3]">
                        E-Ticket dari pembayaran yang sudah terkonfirmasi lunas
                        dan siap dipindai di pintu studio.
                      </p>
                    </div>

                    {authUser.source === 'supabase' && (
                      <button
                        type="button"
                        disabled={historyLoading}
                        onClick={() => void loadHistory()}
                        className={`${BTN_DARK} inline-flex min-h-10 items-center px-4 py-2 text-xs font-bold uppercase tracking-[0.07em]`}
                      >
                        <span className="relative z-[1]">
                          {historyLoading ? 'Memuat...' : 'Muat Ulang'}
                        </span>
                      </button>
                    )}
                  </div>

                  {historyLoading ? (
                    <div className="mt-6 space-y-4" role="status">
                      {Array.from({ length: 2 }).map((_, idx) => (
                        <div
                          key={`tk-sk-${idx}`}
                          className="h-36 border border-[#2d2518] bg-[#12100c]"
                        />
                      ))}
                    </div>
                  ) : historyError ? (
                    <div
                      role="alert"
                      className="mt-6 border border-[#9a6a12] bg-[#12100c] p-5"
                    >
                      <p className="text-sm text-[#f4efe4]">{historyError}</p>
                      <button
                        type="button"
                        onClick={() => void loadHistory()}
                        className={`${BTN_AMBER} mt-4 inline-flex min-h-10 items-center px-4 py-2 text-xs font-bold uppercase tracking-[0.07em]`}
                      >
                        <span className="relative z-[1]">Coba Lagi</span>
                      </button>
                    </div>
                  ) : activeTickets.length === 0 ? (
                    <div className="mt-6 border border-[#2d2518] bg-[#12100c] p-7">
                      <h3 className="font-display text-2xl font-bold uppercase text-[#f4efe4]">
                        Belum Ada Tiket
                      </h3>
                      <p className="mt-2 max-w-[54ch] text-sm text-[#c2b8a3]">
                        Tiket yang pembayarannya sudah berstatus Lunas akan
                        otomatis muncul di sini beserta kode QR E-Ticket.
                      </p>
                      <button
                        type="button"
                        onClick={onGoHome}
                        className={`${BTN_AMBER} mt-5 inline-flex min-h-11 items-center px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em]`}
                      >
                        <span className="relative z-[1]">
                          Pesan Tiket Sekarang
                        </span>
                      </button>
                    </div>
                  ) : (
                    <div className="mt-6 space-y-4">
                      {activeTickets.map((ticket) => {
                        const posterUrl = getTmdbImageUrl(
                          ticket.poster_path,
                          'w185',
                        )
                        const qrPayload = JSON.stringify({
                          app: 'NONTONIN',
                          bookingCode:
                            ticket.booking_code ??
                            ticket.booking_id.slice(0, 8).toUpperCase(),
                          orderId: ticket.order_id,
                          seats: ticket.seat_codes,
                          status: 'PAID',
                        })
                        return (
                          <article
                            key={ticket.id}
                            className="grid grid-cols-1 gap-5 border border-[#4a3c22] bg-[#12100c] p-5 md:grid-cols-[auto_1fr_auto] md:items-center"
                          >
                            <div className="hidden aspect-[2/3] w-[78px] overflow-hidden border border-[#332b1c] bg-[#1b1812] sm:block">
                              {posterUrl ? (
                                <img
                                  src={posterUrl}
                                  alt={`Poster ${ticket.movie_title ?? 'Film'}`}
                                  width={78}
                                  height={117}
                                  loading="lazy"
                                  decoding="async"
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center p-2 text-center text-[10px] font-bold uppercase text-[#9c917d]">
                                  E-Ticket
                                </div>
                              )}
                            </div>

                            <div className="min-w-0 space-y-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="border border-[#ffc24a] bg-[#ffc24a] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.07em] text-[#0b0b0b]">
                                  Lunas · Aktif
                                </span>
                                {ticket.booking_code && (
                                  <span className="tabular font-mono text-xs font-bold text-[#ffd55a]">
                                    {ticket.booking_code}
                                  </span>
                                )}
                              </div>

                              <h3 className="font-display text-2xl font-extrabold uppercase leading-tight text-[#f4efe4]">
                                {ticket.movie_title ?? 'Tiket Bioskop Nontonin'}
                              </h3>

                              <div className="tabular flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#c2b8a3]">
                                {ticket.studio_name && (
                                  <span>
                                    {ticket.studio_name}
                                    {ticket.studio_type
                                      ? ` (${ticket.studio_type})`
                                      : ''}
                                  </span>
                                )}
                                {ticket.seat_codes.length > 0 && (
                                  <span className="font-bold text-[#ffd55a]">
                                    Kursi {ticket.seat_codes.join(', ')}
                                  </span>
                                )}
                                <span>
                                  {ticket.payment_method === 'QRIS'
                                    ? 'QRIS'
                                    : `VA ${ticket.channel_code}`}
                                </span>
                                <span>
                                  {formatDateTimeId(
                                    ticket.paid_at ?? ticket.created_at,
                                  )}
                                </span>
                              </div>

                              <div className="pt-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveTicket(
                                      buildTicketFromHistoryItem(ticket),
                                    )
                                    onOpenPaymentByBookingId(ticket.booking_id)
                                  }}
                                  className={`${BTN_DARK_FILL} inline-flex min-h-9 items-center px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.07em]`}
                                >
                                  <span className="relative z-[1]">
                                    Buka E-Ticket Penuh
                                  </span>
                                </button>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-4 border-t border-[#2d2518] pt-4 md:flex-col md:items-end md:border-l md:border-t-0 md:pl-5 md:pt-0">
                              <div className="border border-[#ffc24a]/70 bg-white p-2">
                                <QRCodeSVG
                                  value={qrPayload}
                                  size={88}
                                  level="M"
                                  includeMargin={false}
                                />
                              </div>
                              <div className="tabular text-right">
                                <div className="text-[10px] font-bold uppercase tracking-[0.07em] text-[#c2b8a3]">
                                  Total Bayar
                                </div>
                                <div className="font-display text-2xl font-extrabold text-[#ffc24a]">
                                  {formatRupiah(ticket.total_amount)}
                                </div>
                              </div>
                            </div>
                          </article>
                        )
                      })}
                    </div>
                  )}
                </motion.div>
              )}

              {activeTab === 'riwayat' && (
                <motion.div
                  key="panel-riwayat"
                  id="account-panel-riwayat"
                  role="tabpanel"
                  aria-labelledby="account-tab-riwayat"
                  initial={reduced ? { opacity: 1 } : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={
                    reduced
                      ? { opacity: 0, transition: { duration: 0.06 } }
                      : {
                        opacity: 0,
                        y: -6,
                        transition: { duration: 0.14, ease: EASE_EXIT },
                      }
                  }
                  transition={{
                    duration: reduced ? 0.08 : 0.24,
                    ease: EASE_OUT_EXPO,
                  }}
                  className="border border-[#332b1c] bg-[#1b1812] p-6 md:p-8"
                >
                  <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#2d2518] pb-5">
                    <div>
                      <h2 className="font-display text-3xl font-extrabold uppercase leading-none text-[#f4efe4] md:text-4xl">
                        Riwayat Transaksi
                      </h2>
                      <p className="mt-2 text-sm text-[#c2b8a3]">
                        Catatan seluruh pembayaran QRIS dan Virtual Account yang
                        tercatat pada akunmu.
                      </p>
                    </div>

                    {authUser.source === 'supabase' && (
                      <button
                        type="button"
                        disabled={historyLoading}
                        onClick={() => void loadHistory()}
                        className={`${BTN_DARK} inline-flex min-h-10 items-center px-4 py-2 text-xs font-bold uppercase tracking-[0.07em]`}
                      >
                        <span className="relative z-[1]">
                          {historyLoading ? 'Memuat...' : 'Muat Ulang'}
                        </span>
                      </button>
                    )}
                  </div>

                  {/* History Status Filter Bar */}
                  {history.length > 0 && (
                    <div
                      role="group"
                      aria-label="Filter status riwayat transaksi"
                      className="mt-5 flex flex-wrap gap-2"
                    >
                      {(
                        [
                          { key: 'ALL', label: `Semua (${history.length})` },
                          {
                            key: 'SETTLED',
                            label: `Lunas (${activeTickets.length})`,
                          },
                          {
                            key: 'PENDING',
                            label: `Menunggu (${history.filter((h) => h.status === 'PENDING').length})`,
                          },
                          {
                            key: 'OTHER',
                            label: `Batal (${history.filter((h) => h.status !== 'SETTLED' && h.status !== 'PENDING').length})`,
                          },
                        ] as const
                      ).map((opt) => {
                        const selected = historyFilter === opt.key
                        return (
                          <motion.button
                            key={opt.key}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setHistoryFilter(opt.key)}
                            whileTap={reduced ? undefined : { scale: 0.95 }}
                            transition={{ duration: 0.14 }}
                            className={`tabular relative min-h-9 rounded border px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.06em] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffc24a] ${selected
                              ? 'border-transparent text-[#0b0b0b]'
                              : 'border-[#3b311f] bg-[#12100c] text-[#c2b8a3] hover:border-[#ffc24a]/70 hover:bg-[#1e1a13] hover:text-[#f4efe4]'
                              }`}
                          >
                            {selected && (
                              <motion.span
                                layoutId="account-history-filter-pill"
                                aria-hidden="true"
                                transition={
                                  reduced
                                    ? { duration: 0.01 }
                                    : {
                                      type: 'spring',
                                      stiffness: 440,
                                      damping: 34,
                                    }
                                }
                                className="pointer-events-none absolute inset-0 rounded border border-[#ffc24a] bg-[#ffc24a] shadow-[0_6px_18px_rgba(255,194,74,0.24)]"
                              />
                            )}
                            <span className="relative z-[1]">{opt.label}</span>
                          </motion.button>
                        )
                      })}
                    </div>
                  )}

                  {historyLoading ? (
                    <div className="mt-6 space-y-3" role="status">
                      {Array.from({ length: 3 }).map((_, idx) => (
                        <div
                          key={`hist-sk-${idx}`}
                          className="h-20 border border-[#2d2518] bg-[#12100c]"
                        />
                      ))}
                    </div>
                  ) : historyError ? (
                    <div
                      role="alert"
                      className="mt-6 border border-[#9a6a12] bg-[#12100c] p-5"
                    >
                      <p className="text-sm text-[#f4efe4]">{historyError}</p>
                      <button
                        type="button"
                        onClick={() => void loadHistory()}
                        className={`${BTN_AMBER} mt-4 inline-flex min-h-10 items-center px-4 py-2 text-xs font-bold uppercase tracking-[0.07em]`}
                      >
                        <span className="relative z-[1]">Coba Lagi</span>
                      </button>
                    </div>
                  ) : (
                    <AnimatePresence mode="wait" initial={false}>
                      {filteredHistory.length === 0 ? (
                        <motion.div
                          key={`history-empty-${historyFilter}`}
                          initial={reduced ? { opacity: 1 } : { opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={
                            reduced
                              ? { opacity: 0, transition: { duration: 0.08 } }
                              : {
                                opacity: 0,
                                y: -5,
                                transition: { duration: 0.14, ease: EASE_EXIT },
                              }
                          }
                          transition={{
                            duration: reduced ? 0.08 : 0.22,
                            ease: EASE_OUT_EXPO,
                          }}
                          className="mt-6 border border-[#2d2518] bg-[#12100c] p-7"
                        >
                          <h3 className="font-display text-2xl font-bold uppercase text-[#f4efe4]">
                            {history.length === 0
                              ? 'Belum Ada Riwayat Transaksi'
                              : 'Tidak Ada Transaksi pada Status Ini'}
                          </h3>
                          <p className="mt-2 max-w-[54ch] text-sm text-[#c2b8a3]">
                            {history.length === 0
                              ? 'Pilih film sedang tayang dan kursi 3D untuk membuat pembayaran QRIS atau Virtual Account.'
                              : 'Pilih filter Semua untuk melihat seluruh riwayat pembayaranmu.'}
                          </p>
                          <button
                            type="button"
                            onClick={
                              history.length === 0
                                ? onGoHome
                                : () => setHistoryFilter('ALL')
                            }
                            className={`${BTN_AMBER} mt-5 inline-flex min-h-11 items-center px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em]`}
                          >
                            <span className="relative z-[1]">
                              {history.length === 0
                                ? 'Pilih Film Sekarang'
                                : 'Tampilkan Semua Riwayat'}
                            </span>
                          </button>
                        </motion.div>
                      ) : (
                        <motion.ul
                          key={`history-list-${historyFilter}`}
                          initial={reduced ? { opacity: 1 } : { opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={
                            reduced
                              ? { opacity: 0, transition: { duration: 0.08 } }
                              : {
                                opacity: 0,
                                y: -5,
                                transition: { duration: 0.14, ease: EASE_EXIT },
                              }
                          }
                          transition={{
                            duration: reduced ? 0.08 : 0.22,
                            ease: EASE_OUT_EXPO,
                          }}
                          className="mt-4 divide-y divide-[#2d2518]"
                        >
                          {filteredHistory.map((item, idx) => {
                            const badge = getPaymentStatusBadge(item.status)
                            const canOpenDetail =
                              item.status === 'PENDING' ||
                              item.status === 'SETTLED'
                            return (
                              <motion.li
                                key={item.id}
                                initial={
                                  reduced ? { opacity: 1 } : { opacity: 0, y: 8 }
                                }
                                animate={{ opacity: 1, y: 0 }}
                                transition={{
                                  duration: reduced ? 0.08 : 0.22,
                                  delay: reduced ? 0 : Math.min(idx * 0.035, 0.18),
                                  ease: EASE_OUT_EXPO,
                                }}
                                className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                              >
                                <div className="min-w-0 space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span
                                      className={`border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.07em] ${badge.className}`}
                                    >
                                      {badge.label}
                                    </span>
                                    <code className="truncate font-mono text-xs font-bold text-[#f4efe4]">
                                      {item.order_id}
                                    </code>
                                  </div>
                                  {item.movie_title && (
                                    <div className="truncate font-display text-lg font-bold uppercase leading-snug text-[#f4efe4]">
                                      {item.movie_title}
                                      {item.seat_codes.length > 0
                                        ? ` · Kursi ${item.seat_codes.join(', ')}`
                                        : ''}
                                    </div>
                                  )}
                                  <div className="tabular text-xs text-[#c2b8a3]">
                                    {item.payment_method === 'QRIS'
                                      ? 'QRIS'
                                      : `Virtual Account ${item.channel_code}`}
                                    {item.studio_name
                                      ? ` · ${item.studio_name}`
                                      : ''}{' '}
                                    ·{' '}
                                    {formatDateTimeId(
                                      item.paid_at ?? item.created_at,
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center justify-between gap-3 sm:justify-end">
                                  <span className="tabular font-display text-2xl font-extrabold text-[#ffc24a]">
                                    {formatRupiah(item.total_amount)}
                                  </span>
                                  {canOpenDetail && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onOpenPaymentByBookingId(item.booking_id)
                                      }
                                      className={`${BTN_DARK_FILL} inline-flex min-h-9 shrink-0 items-center px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.06em]`}
                                    >
                                      <span className="relative z-[1]">
                                        {item.status === 'SETTLED'
                                          ? 'E-Ticket'
                                          : 'Bayar'}
                                      </span>
                                    </button>
                                  )}
                                </div>
                              </motion.li>
                            )
                          })}
                        </motion.ul>
                      )}
                    </AnimatePresence>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </section>
    </div>
  )
}
