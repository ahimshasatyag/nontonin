import { useEffect } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { EASE_EXIT, EASE_OUT_EXPO } from '@/components/motion/Reveal'

interface ExitPaymentModalProps {
  isOpen: boolean
  onCancel: () => void
  onConfirmExit: () => void
}

export function ExitPaymentModal({
  isOpen,
  onCancel,
  onConfirmExit,
}: ExitPaymentModalProps) {
  const reduced = Boolean(useReducedMotion())

  useEffect(() => {
    if (!isOpen) return
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCancel()
      }
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [isOpen, onCancel])

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-payment-modal-title"
          className="on-dark fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
        >
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0.08 : 0.2 }}
            onClick={onCancel}
            className="fixed inset-0 bg-[#080705]/65 backdrop-blur-xs"
          />

          <motion.div
            initial={
              reduced ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.96 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              reduced
                ? { opacity: 0, transition: { duration: 0.08 } }
                : {
                    opacity: 0,
                    y: 8,
                    scale: 0.97,
                    transition: { duration: 0.16, ease: EASE_EXIT },
                  }
            }
            transition={{
              duration: reduced ? 0.08 : 0.26,
              ease: EASE_OUT_EXPO,
            }}
            className="relative z-10 w-full max-w-[420px] overflow-hidden rounded-[24px] border border-[#fff6c4]/24 bg-[#15120c]/82 p-6 text-[#f4efe4] shadow-[0_32px_90px_rgba(0,0,0,0.72),0_0_0_1px_rgba(255,194,74,0.12),inset_0_1.5px_0_rgba(255,246,196,0.34),inset_0_-1px_0_rgba(255,194,74,0.14)] backdrop-blur-2xl backdrop-saturate-150 sm:p-7"
          >
            {/* Liquid glass specular sheen */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 72% 38% at 50% 0%, rgba(255, 224, 130, 0.16) 0%, rgba(255, 194, 74, 0.04) 48%, rgba(255, 194, 74, 0) 78%), linear-gradient(155deg, rgba(255, 246, 196, 0.11) 0%, rgba(255, 246, 196, 0.02) 34%, rgba(0, 0, 0, 0.16) 100%)',
              }}
            />

            <div className="relative z-10">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-red-400/40 bg-red-500/15 text-red-300 shadow-[inset_0_1px_0_rgba(255,214,205,0.28)]">
                <svg
                  aria-hidden="true"
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              </div>

              <h2
                id="exit-payment-modal-title"
                className="mt-4 font-display text-2xl font-extrabold uppercase leading-tight text-[#f4efe4] sm:text-3xl"
              >
                Akhiri Pembayaran?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#d4cbb8]">
                Apakah Anda ingin mengakhiri pembayaran? Jika mengakhiri,
                pembayaran akan gagal.
              </p>

              <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={onCancel}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#fff6c4]/22 bg-[#0c0a07]/60 px-4 text-xs font-bold uppercase tracking-[0.07em] text-[#f4efe4] transition-colors hover:border-[#ffc24a]/80 hover:text-[#ffd55a] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffc24a]"
                >
                  Lanjutkan Bayar
                </button>
                <button
                  type="button"
                  onClick={onConfirmExit}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#9e2a22] px-4 text-xs font-bold uppercase tracking-[0.07em] text-[#f4efe4] shadow-[inset_0_1px_0_rgba(255,255,255,0.24)] transition-all hover:bg-[#b53229] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
                >
                  Ya, Akhiri
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
