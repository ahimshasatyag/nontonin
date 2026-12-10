import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { EASE_EXIT, EASE_OUT_EXPO } from '@/components/motion/Reveal'

interface PaymentSuccessModalProps {
  isOpen: boolean
}

export function PaymentSuccessModal({ isOpen }: PaymentSuccessModalProps) {
  const reduced = Boolean(useReducedMotion())

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="status"
          aria-live="polite"
          aria-labelledby="payment-success-modal-title"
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
              reduced ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.94 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              reduced
                ? { opacity: 0, transition: { duration: 0.08 } }
                : {
                    opacity: 0,
                    y: -8,
                    scale: 0.97,
                    transition: { duration: 0.2, ease: EASE_EXIT },
                  }
            }
            transition={{
              duration: reduced ? 0.08 : 0.28,
              ease: EASE_OUT_EXPO,
            }}
            className="relative z-10 w-full max-w-[420px] overflow-hidden rounded-[24px] border border-emerald-400/35 bg-[#111914]/88 p-7 text-center text-[#f4efe4] shadow-[0_32px_90px_rgba(0,0,0,0.75),0_0_0_1px_rgba(16,185,129,0.16),inset_0_1.5px_0_rgba(209,250,229,0.32),inset_0_-1px_0_rgba(16,185,129,0.18)] backdrop-blur-2xl backdrop-saturate-150 sm:p-8"
          >
            {/* Emerald liquid glass specular sheen */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 72% 40% at 50% 0%, rgba(52, 211, 153, 0.2) 0%, rgba(16, 185, 129, 0.05) 48%, rgba(16, 185, 129, 0) 78%), linear-gradient(155deg, rgba(209, 250, 229, 0.1) 0%, rgba(209, 250, 229, 0.02) 34%, rgba(0, 0, 0, 0.18) 100%)',
              }}
            />

            <div className="relative z-10 flex flex-col items-center">
              <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-400/45 bg-emerald-500/18 text-emerald-300 shadow-[inset_0_1px_0_rgba(209,250,229,0.36)]">
                <svg
                  aria-hidden="true"
                  width="34"
                  height="34"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <motion.circle
                    cx="12"
                    cy="12"
                    r="9.5"
                    stroke="currentColor"
                    strokeOpacity="0.4"
                    strokeWidth="1.8"
                    initial={
                      reduced ? { scale: 1 } : { scale: 0.72, opacity: 0 }
                    }
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{
                      duration: reduced ? 0.08 : 0.28,
                      ease: EASE_OUT_EXPO,
                    }}
                  />
                  <motion.path
                    d="M7.5 12.5l3 3 6-6.5"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={reduced ? { pathLength: 1 } : { pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{
                      duration: reduced ? 0.08 : 0.4,
                      delay: reduced ? 0 : 0.1,
                      ease: EASE_OUT_EXPO,
                    }}
                  />
                </svg>
              </div>

              <h2
                id="payment-success-modal-title"
                className="mt-5 font-display text-3xl font-extrabold uppercase leading-none text-[#f4efe4]"
              >
                Pembayaran Berhasil
              </h2>
              <p className="mt-3 max-w-[34ch] text-sm leading-relaxed text-[#d7e5dc]">
                Berhasil melakukan pembayaran, silakan download atau cetak tiket
                yang sudah ada.
              </p>

              <div className="mt-6 w-full overflow-hidden rounded-full bg-emerald-950/80 p-0.5">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{
                    duration: reduced ? 0.85 : 2.35,
                    ease: 'linear',
                  }}
                  className="h-1.5 w-full origin-left rounded-full bg-gradient-to-r from-emerald-500 to-emerald-300"
                />
              </div>
              <p className="mt-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-emerald-300/90">
                Menuju E-Ticket Aktif...
              </p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
