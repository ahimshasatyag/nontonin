import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import nontoninLogo from '@/assets/nontonin.png'

interface BootSplashProps {
  progress: number
}

export function BootSplash({ progress }: BootSplashProps) {
  const reduced = Boolean(useReducedMotion())
  const target = Math.max(0, Math.min(100, progress))

  const [shown, setShown] = useState(() => Math.round(target))
  const targetRef = useRef(target)
  const displayRef = useRef(target)
  const barRef = useRef<HTMLDivElement | null>(null)
  const rafRef = useRef(0)
  const lastTimeRef = useRef<number | null>(null)

  // Latest target without restarting the RAF loop.
  useEffect(() => {
    targetRef.current = target
    if (!reduced) return
    displayRef.current = target
    setShown(Math.round(target))
    if (barRef.current) {
      barRef.current.style.transform = `scaleX(${target / 100})`
    }
  }, [target, reduced])

  // Single frame-rate independent exponential lerp: no stepping, no restarts,
  // the bar is driven by a compositor-only transform.
  useEffect(() => {
    if (reduced) return

    const tick = (now: number) => {
      const last = lastTimeRef.current ?? now
      // Clamp dt so a background tab never causes a visible jump.
      const dt = Math.min(48, Math.max(0, now - last)) / 1000
      lastTimeRef.current = now

      const current = displayRef.current
      const diff = targetRef.current - current
      const next =
        Math.abs(diff) < 0.02
          ? targetRef.current
          : current + diff * (1 - Math.exp(-5.2 * dt))

      if (next !== current) {
        displayRef.current = next
        if (barRef.current) {
          barRef.current.style.transform = `scaleX(${next / 100})`
        }
        const rounded = Math.round(next)
        setShown((prev) => (prev === rounded ? prev : rounded))
      }

      rafRef.current = window.requestAnimationFrame(tick)
    }

    rafRef.current = window.requestAnimationFrame(tick)
    return () => {
      window.cancelAnimationFrame(rafRef.current)
      lastTimeRef.current = null
    }
  }, [reduced])

  return (
    <motion.div
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center overflow-hidden bg-[#12100c] text-[#f4efe4]"
      initial={false}
      exit={
        reduced
          ? { opacity: 0, transition: { duration: 0.01 } }
          : { opacity: 0, transition: { duration: 0.18, ease: [0.4, 0, 1, 1] } }
      }
      role="status"
      aria-live="polite"
      aria-label={`Memuat Nontonin ${shown} persen`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 52% 38% at 50% 46%, rgba(255, 194, 74, 0.16) 0%, rgba(229, 163, 43, 0.06) 34%, rgba(18, 16, 12, 0) 72%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-[#ffc24a]"
      />

      <div className="relative flex w-[min(560px,92vw)] flex-col items-center px-6">
        <div className="relative flex w-full flex-col items-center pt-6">
          <img
            src={nontoninLogo}
            alt="Nontonin"
            width={400}
            height={400}
            decoding="async"
            fetchPriority="high"
            draggable={false}
            className={[
              'pointer-events-none relative z-[1] -my-[92px] h-[320px] w-[320px] select-none object-contain sm:-my-[114px] sm:h-[400px] sm:w-[400px]',
              reduced ? '' : 'nontonin-logo-bounce',
            ]
              .filter(Boolean)
              .join(' ')}
          />
          <span
            aria-hidden="true"
            className={[
              'mt-3 block h-[12px] w-[140px] rounded-[999px] bg-[#0b0b0b]/70 sm:w-[168px]',
              reduced ? '' : 'nontonin-logo-shadow',
            ]
              .filter(Boolean)
              .join(' ')}
            style={reduced ? { opacity: 0.28 } : undefined}
          />
        </div>

        <div className="mt-6 w-full sm:mt-7">
          <div className="mb-3 flex items-end justify-between gap-4">
            <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#a89d87]">
              Memuat
            </span>
            <span className="font-(family-name:--font-display) text-[2rem] font-bold leading-none tabular-nums text-[#ffc24a]">
              {shown}%
            </span>
          </div>
          <div
            className="h-[4px] w-full overflow-hidden bg-[#2a2418]"
            role="progressbar"
            aria-label="Progres memuat"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={shown}
            aria-valuetext={`${shown}%`}
          >
            <div
              ref={barRef}
              className="relative h-full origin-left bg-[#ffc24a] will-change-transform"
              style={{ transform: `scaleX(${Math.max(0, Math.min(1, target / 100))})` }}
            >
              <span
                aria-hidden="true"
                className="absolute inset-y-0 right-0 w-10 translate-x-1/2 bg-[linear-gradient(90deg,rgba(255,194,74,0),rgba(255,240,186,0.62),rgba(255,194,74,0))]"
              />
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
