import { type ReactNode, useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'

export const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const
export const EASE_EXIT = [0.4, 0, 1, 1] as const

interface DirectionalState {
  visible: boolean
  hiddenY: number
}

/**
 * Bi-directional IntersectionObserver attached to a STATIC un-transformed wrapper.
 * Because the observed element never translates on Y, its bounding rect never oscillates
 * across the viewport boundary while animating (eliminating scroll jitter).
 */
function useDirectionalScrollReveal(
  offsetY: number,
  disabled: boolean,
): {
  ref: React.RefObject<HTMLDivElement | null>
  state: DirectionalState
} {
  const ref = useRef<HTMLDivElement | null>(null)
  const [state, setState] = useState<DirectionalState>({
    visible: disabled,
    hiddenY: offsetY,
  })

  useEffect(() => {
    if (disabled) {
      setState({ visible: true, hiddenY: 0 })
      return
    }
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setState({ visible: true, hiddenY: 0 })
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return
        if (entry.isIntersecting) {
          setState((prev) => (prev.visible ? prev : { ...prev, visible: true }))
        } else {
          const isAboveViewport = entry.boundingClientRect.top < 0
          const nextHiddenY = isAboveViewport ? -offsetY : offsetY
          setState((prev) =>
            !prev.visible && prev.hiddenY === nextHiddenY
              ? prev
              : { visible: false, hiddenY: nextHiddenY },
          )
        }
      },
      {
        threshold: 0.04,
        rootMargin: '20px 0px -16px 0px',
      },
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [offsetY, disabled])

  return { ref, state }
}

interface RevealProps {
  children: ReactNode
  delay?: number
  duration?: number
  y?: number
  className?: string
  wrapperClassName?: string
  immediate?: boolean
}

/**
 * Smooth bi-directional scroll reveal (scroll down & scroll up) powered by motion/react.
 * Outer static wrapper holds the IntersectionObserver; inner motion.div runs GPU-only transform + opacity.
 */
export function Reveal({
  children,
  delay = 0,
  duration = 0.48,
  y = 24,
  className,
  wrapperClassName,
  immediate = false,
}: RevealProps) {
  const reduced = Boolean(useReducedMotion())
  const { ref, state } = useDirectionalScrollReveal(y, reduced || immediate)

  if (immediate || reduced) {
    return (
      <div className={wrapperClassName}>
        <motion.div
          initial={reduced ? { opacity: 1 } : { opacity: 0, y }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: reduced ? 0.1 : duration,
            delay: reduced ? 0 : delay,
            ease: EASE_OUT_EXPO,
          }}
          className={className}
        >
          {children}
        </motion.div>
      </div>
    )
  }

  return (
    <div ref={ref} className={wrapperClassName}>
      <motion.div
        initial={{ opacity: 0, y }}
        animate={
          state.visible
            ? { opacity: 1, y: 0 }
            : { opacity: 0, y: state.hiddenY }
        }
        transition={
          state.visible
            ? { duration, delay, ease: EASE_OUT_EXPO }
            : { duration: 0.18, delay: 0, ease: EASE_EXIT }
        }
        className={className}
      >
        {children}
      </motion.div>
    </div>
  )
}

interface ApertureRevealProps {
  children: ReactNode
  delay?: number
  duration?: number
  className?: string
}

/**
 * Masked vertical settle reveal for focal stage headlines (GPU-only transform + opacity, no clip-path repaint).
 */
export function ApertureReveal({
  children,
  delay = 0,
  duration = 0.5,
  className,
}: ApertureRevealProps) {
  const reduced = Boolean(useReducedMotion())
  const { ref, state } = useDirectionalScrollReveal(20, reduced)

  if (reduced) {
    return <div className={className}>{children}</div>
  }

  return (
    <div ref={ref} className={className ? `overflow-hidden ${className}` : 'overflow-hidden'}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={
          state.visible
            ? { opacity: 1, y: 0 }
            : { opacity: 0, y: state.hiddenY }
        }
        transition={
          state.visible
            ? { duration, delay, ease: EASE_OUT_EXPO }
            : { duration: 0.18, delay: 0, ease: EASE_EXIT }
        }
      >
        {children}
      </motion.div>
    </div>
  )
}

interface RevealItemProps {
  children: ReactNode
  index: number
  className?: string
  wrapperClassName?: string
}

/**
 * Bi-directional staggered card/row scroll reveal with static outer observer wrapper.
 */
export function RevealItem({
  children,
  index,
  className,
  wrapperClassName,
}: RevealItemProps) {
  const reduced = Boolean(useReducedMotion())
  const { ref, state } = useDirectionalScrollReveal(22, reduced)
  const rowStagger = (index % 4) * 0.045

  if (reduced) {
    return (
      <div className={wrapperClassName ? `h-full ${wrapperClassName}` : 'h-full'}>
        <div className={className}>{children}</div>
      </div>
    )
  }

  return (
    <div ref={ref} className={wrapperClassName ? `h-full ${wrapperClassName}` : 'h-full'}>
      <motion.div
        initial={{ opacity: 0, y: 22 }}
        animate={
          state.visible
            ? { opacity: 1, y: 0 }
            : { opacity: 0, y: state.hiddenY }
        }
        transition={
          state.visible
            ? { duration: 0.46, delay: rowStagger, ease: EASE_OUT_EXPO }
            : { duration: 0.18, delay: 0, ease: EASE_EXIT }
        }
        className={className ? `h-full ${className}` : 'h-full'}
      >
        {children}
      </motion.div>
    </div>
  )
}
