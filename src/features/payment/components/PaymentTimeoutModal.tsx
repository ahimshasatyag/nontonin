import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { EASE_EXIT, EASE_OUT_EXPO } from '@/components/motion/Reveal'

interface PaymentTimeoutModalProps {
  isOpen: boolean
  onReturnToSeats: () => void
  onGoHome: () => void
}

export function PaymentTimeoutModal({
  isOpen,
  onReturnToSeats,
  onGoHome,
}: PaymentTimeoutModalProps) {
  const reduced = Boolean(useReducedMotion())

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="payment-timeout-modal-title"
          className="on-dark fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
        >
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0.08 : 0.2 }}
            className="fixed inset-0 bg-[#080705]/70 backdrop-blur-xs"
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
            className="relative z-10 w-full max-w-[420px] overflow-hidden rounded-[24px] border border-red-400/30 bg-[#15120c]/86 p-6 text-[#f4efe4] shadow-[0_32px_90px_rgba(0,0,0,0.75),0_0_0_1px_rgba(239,68,68,0.14),inset_0_1.5px_0_rgba(255,214,205,0.28),inset_0_-1px_0_rgba(239,68,68,0.14)] backdrop-blur-2xl backdrop-saturate-150 sm:p-7"
          >
            {/* Liquid glass specular sheen */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 72% 38% at 50% 0%, rgba(248, 113, 113, 0.16) 0%, rgba(239, 68, 68, 0.04) 48%, rgba(239, 68, 68, 0) 78%), linear-gradient(155deg, rgba(255, 224, 218, 0.09) 0%, rgba(255, 246, 196, 0.015) 34%, rgba(0, 0, 0, 0.18) 100%)',
              }}
            />

            <div className="relative z-10">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-red-400/45 bg-red-500/18 text-red-300 shadow-[inset_0_1px_0_rgba(255,214,205,0.3)]">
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
                  <circle cx="12" cy="12" r="9.5" />
                  <polyline points="12 7 12 12 15.5 14" />
                </svg>
              </div>

              <h2
                id="payment-timeout-modal-title"
                className="mt-4 font-display text-2xl font-extrabold uppercase leading-tight text-[#f4efe4] sm:text-3xl"
              >
                Batas Waktu Habis
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#d4cbb8]">
                Pembayaran gagal, silakan pesan kursi kembali.
              </p>

              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={onReturnToSeats}
                  className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-[#ffc24a] px-4 text-xs font-bold uppercase tracking-[0.07em] text-[#0b0b0b] shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] transition-all hover:bg-[#ffd55a] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffc24a]"
                >
                  Pesan Kursi Kembali
                </button>
                <button
                  type="button"
                  onClick={onGoHome}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#fff6c4]/22 bg-[#0c0a07]/60 px-4 text-xs font-bold uppercase tracking-[0.07em] text-[#f4efe4] transition-colors hover:border-[#ffc24a]/80 hover:text-[#ffd55a] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffc24a]"
                >
                  Beranda
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
