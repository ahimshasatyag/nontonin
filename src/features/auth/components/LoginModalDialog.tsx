import { useEffect, useId, useRef, useState } from 'react'
import {
  AnimatePresence,
  motion,
  useAnimationControls,
  useReducedMotion,
} from 'motion/react'
import { EASE_EXIT, EASE_OUT_EXPO } from '@/components/motion/Reveal'
import { useAuthStore } from '@/stores/useAuthStore'

type AuthTab = 'login' | 'register'
type SubmitState = 'idle' | 'loading' | 'success' | 'error'

interface LoginModalDialogProps {
  isOpen: boolean
  onClose: () => void
  returnFocusTo?: React.RefObject<HTMLElement | null>
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selectors = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(', ')
  return Array.from(container.querySelectorAll<HTMLElement>(selectors)).filter(
    (el) => !el.hasAttribute('hidden') && el.offsetParent !== null,
  )
}

export function LoginModalDialog({
  isOpen,
  onClose,
  returnFocusTo,
}: LoginModalDialogProps) {
  const user = useAuthStore((s) => s.user)
  const supabaseConfigured = useAuthStore((s) => s.supabaseConfigured)
  const signIn = useAuthStore((s) => s.signIn)
  const signUp = useAuthStore((s) => s.signUp)
  const signOut = useAuthStore((s) => s.signOut)

  const [activeTab, setActiveTab] = useState<AuthTab>('login')
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitState, setSubmitState] = useState<SubmitState>('idle')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const buttonShakeControls = useAnimationControls()

  const dialogRef = useRef<HTMLDivElement | null>(null)
  const emailInputRef = useRef<HTMLInputElement | null>(null)
  const nameInputRef = useRef<HTMLInputElement | null>(null)
  const closeButtonRef = useRef<HTMLButtonElement | null>(null)
  const previousFocusedRef = useRef<HTMLElement | null>(null)
  const feedbackTimerRef = useRef<number | null>(null)

  const headingId = useId()
  const nameFieldId = useId()
  const emailFieldId = useId()
  const passwordFieldId = useId()
  const confirmPasswordFieldId = useId()
  const reduced = useReducedMotion()
  const initialFocusStateRef = useRef({ user, activeTab })
  initialFocusStateRef.current = { user, activeTab }

  useEffect(() => {
    if (!isOpen) return

    previousFocusedRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const focusTimer = window.setTimeout(() => {
      const { user: currentUser, activeTab: currentTab } =
        initialFocusStateRef.current
      if (currentUser) {
        closeButtonRef.current?.focus()
      } else if (currentTab === 'register') {
        nameInputRef.current?.focus()
      } else {
        emailInputRef.current?.focus()
      }
    }, 40)

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab' || !dialogRef.current) return

      const focusables = getFocusableElements(dialogRef.current)
      if (focusables.length === 0) return

      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      const current = document.activeElement

      if (event.shiftKey && current === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && current === last) {
        event.preventDefault()
        first.focus()
      }
    }

    window.addEventListener('keydown', onKeyDown)

    return () => {
      window.clearTimeout(focusTimer)
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      const targetToRestore =
        returnFocusTo?.current ?? previousFocusedRef.current
      if (targetToRestore && document.contains(targetToRestore)) {
        targetToRestore.focus()
      }
    }
  }, [isOpen, onClose, returnFocusTo])

  const clearFeedbackTimer = () => {
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current)
      feedbackTimerRef.current = null
    }
  }

  useEffect(() => {
    if (!isOpen) {
      clearFeedbackTimer()
      setSubmitState('idle')
    }
    return () => {
      clearFeedbackTimer()
    }
  }, [isOpen])

  const resetMessages = () => {
    setErrorMessage(null)
    setStatusMessage(null)
  }

  const clearErrorFeedback = () => {
    if (submitState === 'error') {
      clearFeedbackTimer()
      setSubmitState('idle')
    }
  }

  const triggerErrorFeedback = (message: string) => {
    clearFeedbackTimer()
    setErrorMessage(message)
    setSubmitState('error')
    if (!reduced) {
      void buttonShakeControls.start({
        x: [0, -6, 6, -4, 4, 0],
        transition: { duration: 0.36, ease: EASE_OUT_EXPO },
      })
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setSubmitState('idle')
      feedbackTimerRef.current = null
    }, 1800)
  }

  const handleSwitchTab = (nextTab: AuthTab) => {
    clearFeedbackTimer()
    setActiveTab(nextTab)
    setSubmitState('idle')
    resetMessages()
    setConfirmPassword('')
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitState === 'loading' || submitState === 'success') return
    clearFeedbackTimer()
    resetMessages()

    const trimmedEmail = email.trim()
    if (activeTab === 'register' && displayName.trim().length < 2) {
      triggerErrorFeedback('Masukkan nama lengkap minimal 2 karakter.')
      nameInputRef.current?.focus()
      return
    }
    if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
      triggerErrorFeedback('Masukkan alamat email yang valid.')
      emailInputRef.current?.focus()
      return
    }
    if (password.length < 6) {
      triggerErrorFeedback('Kata sandi minimal terdiri dari 6 karakter.')
      return
    }
    if (activeTab === 'register' && password !== confirmPassword) {
      triggerErrorFeedback('Konfirmasi kata sandi belum sama.')
      return
    }

    setIsSubmitting(true)
    setSubmitState('loading')
    try {
      if (activeTab === 'login') {
        await signIn(trimmedEmail, password)
        setPassword('')
        setConfirmPassword('')
        setSubmitState('success')
        feedbackTimerRef.current = window.setTimeout(() => {
          setSubmitState('idle')
          feedbackTimerRef.current = null
          onClose()
        }, reduced ? 260 : 820)
      } else {
        const result = await signUp(displayName, trimmedEmail, password)
        setPassword('')
        setConfirmPassword('')
        setSubmitState('success')
        feedbackTimerRef.current = window.setTimeout(() => {
          setSubmitState('idle')
          feedbackTimerRef.current = null
          if (result.needsConfirmation) {
            setStatusMessage(
              'Akun berhasil dibuat. Periksa kotak masuk email Anda untuk konfirmasi sebelum masuk.',
            )
            setActiveTab('login')
          } else {
            onClose()
          }
        }, reduced ? 260 : 820)
      }
    } catch (err: unknown) {
      triggerErrorFeedback(
        err instanceof Error
          ? err.message
          : 'Permintaan autentikasi tidak dapat diproses saat ini.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSignOut = async () => {
    setIsSubmitting(true)
    resetMessages()
    try {
      await signOut()
      setStatusMessage('Anda sudah keluar dari akun.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const initialLetter = user
    ? (user.displayName || user.email).trim().charAt(0).toUpperCase() || 'N'
    : 'N'

  const showAccountView = Boolean(user && submitState !== 'success')

  const headingKey = showAccountView ? 'account' : activeTab
  const headingText = showAccountView
    ? 'Akun Nontonin'
    : activeTab === 'login'
      ? 'Masuk Akun'
      : 'Buat Akun'

  const fieldTransition = {
    duration: reduced ? 0.08 : 0.3,
    ease: EASE_OUT_EXPO,
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={headingId}
          className="on-dark fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
        >
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0.08 : 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#080705]/58"
          />

          <motion.div
            ref={dialogRef}
            data-lenis-prevent
            initial={
              reduced ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.97 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              reduced
                ? { opacity: 0, transition: { duration: 0.08 } }
                : {
                    opacity: 0,
                    y: 8,
                    scale: 0.98,
                    transition: { duration: 0.16, ease: EASE_EXIT },
                  }
            }
            transition={{
              duration: reduced ? 0.08 : 0.28,
              ease: EASE_OUT_EXPO,
            }}
            className="relative z-10 max-h-[90vh] w-full max-w-[420px] overflow-y-auto rounded-[24px] border border-[#fff6c4]/24 bg-[#15120c]/70 text-[#f4efe4] backdrop-blur-2xl backdrop-saturate-150 shadow-[0_32px_90px_rgba(0,0,0,0.72),0_0_0_1px_rgba(255,194,74,0.12),inset_0_1.5px_0_rgba(255,246,196,0.34),inset_0_-1px_0_rgba(255,194,74,0.16)]"
          >
            {/* Liquid glass specular sheen & warm top refraction */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[24px]"
              style={{
                background:
                  'radial-gradient(ellipse 70% 34% at 50% 0%, rgba(255, 224, 130, 0.18) 0%, rgba(255, 194, 74, 0.04) 48%, rgba(255, 194, 74, 0) 76%), linear-gradient(155deg, rgba(255, 246, 196, 0.13) 0%, rgba(255, 246, 196, 0.02) 32%, rgba(0, 0, 0, 0.16) 100%)',
              }}
            />

            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Tutup dialog akun"
              className="absolute right-4 top-4 z-20 inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[#fff6c4]/18 bg-[#0c0a07]/45 text-[#f4efe4] transition-colors hover:border-[#ffc24a]/80 hover:bg-[#1b1812]/80 hover:text-[#ffd55a] active:bg-[#241e14]"
            >
              <svg
                aria-hidden="true"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>

            {/* Centered Large Brand Crest & Title */}
            <div className="relative z-10 flex flex-col items-center px-6 pb-4 pt-7 text-center sm:px-7 sm:pt-8">
              <div className="flex h-24 w-24 items-center justify-center overflow-hidden sm:h-28 sm:w-28">
                <img
                  src="/logo.png"
                  alt="Logo Nontonin"
                  width={180}
                  height={180}
                  className="h-44 w-44 max-w-none shrink-0 object-contain drop-shadow-[0_10px_24px_rgba(255,194,74,0.22)] sm:h-52 sm:w-52"
                />
              </div>

              <div className="mt-2 h-9 overflow-hidden">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.h2
                    key={headingKey}
                    id={headingId}
                    initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={
                      reduced
                        ? { opacity: 0, transition: { duration: 0.06 } }
                        : {
                            opacity: 0,
                            y: -8,
                            transition: { duration: 0.14, ease: EASE_EXIT },
                          }
                    }
                    transition={{
                      duration: reduced ? 0.08 : 0.22,
                      ease: EASE_OUT_EXPO,
                    }}
                    className="font-display text-[2rem] font-extrabold uppercase leading-none tracking-[-0.02em] text-[#f4efe4]"
                  >
                    {headingText}
                  </motion.h2>
                </AnimatePresence>
              </div>
            </div>

            <div className="relative z-10 px-6 pb-6 pt-2 sm:px-7 sm:pb-7">
              {showAccountView && user ? (
                <div className="space-y-5">
                  <div className="flex items-center gap-3.5 rounded-2xl border border-[#fff6c4]/16 bg-[#0b0907]/55 p-4 shadow-[inset_0_1px_0_rgba(255,246,196,0.12)]">
                    <span
                      aria-hidden="true"
                      className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#ffc24a]/70 bg-[#18140d]/85 font-display text-2xl font-extrabold uppercase text-[#ffc24a]"
                    >
                      {initialLetter}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-2xl font-bold uppercase leading-tight text-[#f4efe4]">
                        {user.displayName}
                      </p>
                      <p className="truncate text-sm text-[#d4cbb8]">
                        {user.email}
                      </p>
                    </div>
                  </div>

                  {statusMessage && (
                    <div
                      role="status"
                      className="rounded-xl border border-[#c88a1e]/55 bg-[#231b0d]/80 px-3.5 py-2.5 text-sm text-[#f4efe4]"
                    >
                      {statusMessage}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#fff6c4]/20 bg-[#0c0a07]/55 px-4 text-xs font-bold uppercase tracking-[0.08em] text-[#f4efe4] transition-colors hover:border-[#ffc24a]/80 hover:text-[#ffd55a] active:bg-[#1f1a12]"
                    >
                      Lanjut Jelajah
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void handleSignOut()}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#ffc24a] px-4 text-xs font-bold uppercase tracking-[0.08em] text-[#0b0b0b] shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] transition-colors hover:bg-[#ffd55a] active:bg-[#e5a32b] disabled:bg-[#332b1c] disabled:text-[#8c8270]"
                    >
                      {isSubmitting ? 'Memproses...' : 'Keluar Akun'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div
                    role="tablist"
                    aria-label="Mode autentikasi"
                    className="relative grid grid-cols-2 rounded-xl border border-[#fff6c4]/14 bg-[#0b0907]/55 p-1 shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)]"
                  >
                    {(
                      [
                        { id: 'login', label: 'Masuk' },
                        { id: 'register', label: 'Daftar' },
                      ] as const
                    ).map((tab) => {
                      const isActive = activeTab === tab.id
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => handleSwitchTab(tab.id)}
                          className={`relative min-h-11 rounded-lg px-4 text-xs font-bold uppercase tracking-[0.08em] transition-colors duration-200 ${
                            isActive
                              ? 'text-[#0b0b0b]'
                              : 'text-[#d4cbb8] hover:text-[#f4efe4]'
                          }`}
                        >
                          {isActive && (
                            <motion.span
                              layoutId="auth-modal-tab-indicator"
                              transition={{
                                duration: reduced ? 0.06 : 0.28,
                                ease: EASE_OUT_EXPO,
                              }}
                              className="absolute inset-0 rounded-lg bg-[#ffc24a] shadow-[inset_0_1px_0_rgba(255,255,255,0.42)]"
                            />
                          )}
                          <span className="relative z-10">{tab.label}</span>
                        </button>
                      )
                    })}
                  </div>

                  <AnimatePresence initial={false}>
                    {errorMessage && (
                      <motion.div
                        key="auth-error"
                        initial={
                          reduced ? { opacity: 0 } : { opacity: 0, height: 0, y: -4 }
                        }
                        animate={{ opacity: 1, height: 'auto', y: 0 }}
                        exit={
                          reduced ? { opacity: 0 } : { opacity: 0, height: 0, y: -4 }
                        }
                        transition={{
                          duration: reduced ? 0.08 : 0.22,
                          ease: EASE_OUT_EXPO,
                        }}
                        className="overflow-hidden"
                      >
                        <div
                          role="alert"
                          className="rounded-xl border border-[#e0705c]/65 bg-[#361613]/85 px-3.5 py-2.5 text-sm text-[#ffd9d1]"
                        >
                          {errorMessage}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <AnimatePresence initial={false}>
                    {statusMessage && (
                      <motion.div
                        key="auth-status"
                        initial={
                          reduced ? { opacity: 0 } : { opacity: 0, height: 0, y: -4 }
                        }
                        animate={{ opacity: 1, height: 'auto', y: 0 }}
                        exit={
                          reduced ? { opacity: 0 } : { opacity: 0, height: 0, y: -4 }
                        }
                        transition={{
                          duration: reduced ? 0.08 : 0.22,
                          ease: EASE_OUT_EXPO,
                        }}
                        className="overflow-hidden"
                      >
                        <div
                          role="status"
                          className="rounded-xl border border-[#c88a1e]/60 bg-[#231b0d]/80 px-3.5 py-2.5 text-sm text-[#f4efe4]"
                        >
                          {statusMessage}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <form onSubmit={(e) => void handleSubmit(e)} noValidate>
                    <AnimatePresence initial={false}>
                      {activeTab === 'register' && (
                        <motion.div
                          key="field-display-name"
                          initial={
                            reduced
                              ? { opacity: 0 }
                              : { opacity: 0, height: 0, y: -6 }
                          }
                          animate={{ opacity: 1, height: 'auto', y: 0 }}
                          exit={
                            reduced
                              ? { opacity: 0 }
                              : { opacity: 0, height: 0, y: -6 }
                          }
                          transition={fieldTransition}
                          className="overflow-hidden"
                        >
                          <div className="pb-3.5">
                            <label
                              htmlFor={nameFieldId}
                              className="mb-1.5 block text-xs font-bold uppercase tracking-[0.08em] text-[#d8cfbe]"
                            >
                              Nama Lengkap
                            </label>
                            <input
                              ref={nameInputRef}
                              id={nameFieldId}
                              name="displayName"
                              type="text"
                              autoComplete="name"
                              required
                              value={displayName}
                              onChange={(e) => {
                                setDisplayName(e.target.value)
                                clearErrorFeedback()
                              }}
                              placeholder="Nama Anda"
                              className="min-h-11 w-full rounded-xl border border-[#fff6c4]/16 bg-[#0b0907]/55 px-3.5 text-sm text-[#f4efe4] placeholder:text-[#b8ae99] shadow-[inset_0_1px_2px_rgba(0,0,0,0.4)] transition-colors hover:border-[#ffd55a]/45 focus:border-[#ffc24a] focus:bg-[#0b0907]/80"
                            />
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <div className="pb-3.5">
                      <label
                        htmlFor={emailFieldId}
                        className="mb-1.5 block text-xs font-bold uppercase tracking-[0.08em] text-[#d8cfbe]"
                      >
                        Email
                      </label>
                      <input
                        ref={emailInputRef}
                        id={emailFieldId}
                        name="email"
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value)
                          clearErrorFeedback()
                        }}
                        placeholder="nama@email.com"
                        className="min-h-11 w-full rounded-xl border border-[#fff6c4]/16 bg-[#0b0907]/55 px-3.5 text-sm text-[#f4efe4] placeholder:text-[#b8ae99] shadow-[inset_0_1px_2px_rgba(0,0,0,0.4)] transition-colors hover:border-[#ffd55a]/45 focus:border-[#ffc24a] focus:bg-[#0b0907]/80"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={passwordFieldId}
                        className="mb-1.5 block text-xs font-bold uppercase tracking-[0.08em] text-[#d8cfbe]"
                      >
                        Kata Sandi
                      </label>
                      <div className="flex overflow-hidden rounded-xl border border-[#fff6c4]/16 bg-[#0b0907]/55 shadow-[inset_0_1px_2px_rgba(0,0,0,0.4)] transition-colors hover:border-[#ffd55a]/45 focus-within:border-[#ffc24a] focus-within:bg-[#0b0907]/80">
                        <input
                          id={passwordFieldId}
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete={
                            activeTab === 'register'
                              ? 'new-password'
                              : 'current-password'
                          }
                          required
                          minLength={6}
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value)
                            clearErrorFeedback()
                          }}
                          placeholder={
                            activeTab === 'register'
                              ? 'Minimal 6 karakter'
                              : 'Masukkan kata sandi'
                          }
                          className="search-input-clean min-h-11 w-full bg-transparent px-3.5 text-sm text-[#f4efe4] placeholder:text-[#b8ae99]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-pressed={showPassword}
                          className="min-h-11 shrink-0 border-l border-[#fff6c4]/12 px-3 text-[11px] font-bold uppercase tracking-[0.06em] text-[#d4cbb8] transition-colors hover:text-[#ffd55a] focus-visible:outline-offset-[-3px]"
                        >
                          {showPassword ? 'Sembunyikan' : 'Tampilkan'}
                        </button>
                      </div>
                    </div>

                    <AnimatePresence initial={false}>
                      {activeTab === 'register' && (
                        <motion.div
                          key="field-confirm-password"
                          initial={
                            reduced
                              ? { opacity: 0 }
                              : { opacity: 0, height: 0, y: -6 }
                          }
                          animate={{ opacity: 1, height: 'auto', y: 0 }}
                          exit={
                            reduced
                              ? { opacity: 0 }
                              : { opacity: 0, height: 0, y: -6 }
                          }
                          transition={fieldTransition}
                          className="overflow-hidden"
                        >
                          <div className="pt-3.5">
                            <label
                              htmlFor={confirmPasswordFieldId}
                              className="mb-1.5 block text-xs font-bold uppercase tracking-[0.08em] text-[#d8cfbe]"
                            >
                              Konfirmasi Kata Sandi
                            </label>
                            <input
                              id={confirmPasswordFieldId}
                              name="confirmPassword"
                              type={showPassword ? 'text' : 'password'}
                              autoComplete="new-password"
                              required
                              minLength={6}
                              value={confirmPassword}
                              onChange={(e) => {
                                setConfirmPassword(e.target.value)
                                clearErrorFeedback()
                              }}
                              placeholder="Ulangi kata sandi"
                              className="min-h-11 w-full rounded-xl border border-[#fff6c4]/16 bg-[#0b0907]/55 px-3.5 text-sm text-[#f4efe4] placeholder:text-[#b8ae99] shadow-[inset_0_1px_2px_rgba(0,0,0,0.4)] transition-colors hover:border-[#ffd55a]/45 focus:border-[#ffc24a] focus:bg-[#0b0907]/80"
                            />
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <motion.button
                      type="submit"
                      disabled={
                        isSubmitting ||
                        submitState === 'loading' ||
                        submitState === 'success'
                      }
                      animate={buttonShakeControls}
                      className={`mt-5 inline-flex min-h-12 w-full items-center justify-center overflow-hidden rounded-xl px-5 text-xs font-bold uppercase tracking-[0.08em] transition-colors duration-300 ease-out ${
                        submitState === 'success'
                          ? 'bg-[#116943] text-[#f4efe4] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'
                          : submitState === 'error'
                            ? 'bg-[#9e2a22] text-[#f4efe4] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] hover:bg-[#b53229]'
                            : submitState === 'loading'
                              ? 'bg-[#e5a32b] text-[#0b0b0b] shadow-[inset_0_1px_0_rgba(255,255,255,0.36)]'
                              : 'bg-[#ffc24a] text-[#0b0b0b] shadow-[inset_0_1px_0_rgba(255,255,255,0.48)] hover:bg-[#ffd55a] active:bg-[#e5a32b]'
                      }`}
                    >
                      <AnimatePresence mode="wait" initial={false}>
                        {submitState === 'loading' ? (
                          <motion.span
                            key="state-loading"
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
                        ) : submitState === 'success' ? (
                          <motion.span
                            key="state-success"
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
                                  reduced ? { scale: 1 } : { scale: 0.75, opacity: 0 }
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
                              {activeTab === 'login'
                                ? 'Berhasil Masuk'
                                : 'Akun Berhasil Dibuat'}
                            </span>
                          </motion.span>
                        ) : submitState === 'error' ? (
                          <motion.span
                            key="state-error"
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
                                  reduced ? { scale: 1 } : { scale: 0.78, opacity: 0 }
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
                            <span>
                              {activeTab === 'login'
                                ? 'Gagal Masuk'
                                : 'Gagal Membuat Akun'}
                            </span>
                          </motion.span>
                        ) : (
                          <motion.span
                            key={`state-idle-${activeTab}`}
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
                          >
                            {activeTab === 'login'
                              ? 'Masuk ke Akun'
                              : 'Buat Akun'}
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </motion.button>
                  </form>

                  {!supabaseConfigured && (
                    <p className="border-t border-[#fff6c4]/12 pt-3 text-center text-xs leading-relaxed text-[#d4cbb8]">
                      Kredensial Supabase belum diatur di .env.local. Sesi masuk disimpan lokal di browser ini.
                    </p>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
