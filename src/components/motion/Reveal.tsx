import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'

export const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const
export const EASE_EXIT = [0.4, 0, 1, 1] as const

interface RevealProps {
  children: ReactNode
  delay?: number
  duration?: number
  y?: number
  className?: string
  immediate?: boolean
}

/**
 * Smooth entrance/scroll reveal powered by motion/react.
 * Starts from an already-visible state (per craft-floor & animate.md) so below-the-fold
 * content is never trapped invisible, while still delivering crisp exponential ease-out motion.
 */
export function Reveal({
  children,
  delay = 0,
  duration = 0.48,
  y = 14,
  className,
  immediate = false,
}: RevealProps) {
  const reduced = useReducedMotion()

  const hidden = reduced ? { opacity: 1 } : { opacity: 0.82, y }
  const visible = reduced ? { opacity: 1 } : { opacity: 1, y: 0 }
  const transition = {
    duration: reduced ? 0.12 : duration,
    delay: reduced ? 0 : delay,
    ease: EASE_OUT_EXPO,
  }

  if (immediate) {
    return (
      <motion.div
        initial={reduced ? { opacity: 1 } : { opacity: 0.01, y }}
        animate={visible}
        transition={transition}
        className={className}
      >
        {children}
      </motion.div>
    )
  }

  return (
    <motion.div
      initial={hidden}
      whileInView={visible}
      viewport={{ once: true, amount: 0.05 }}
      transition={transition}
      className={className}
    >
      {children}
    </motion.div>
  )
}

interface ApertureRevealProps {
  children: ReactNode
  delay?: number
  duration?: number
  className?: string
}

/**
 * Cinema aperture clip-path + vertical settle reveal for focal stage headlines.
 */
export function ApertureReveal({
  children,
  delay = 0,
  duration = 0.56,
  className,
}: ApertureRevealProps) {
  const reduced = useReducedMotion()

  return (
    <motion.div
      initial={
        reduced
          ? { opacity: 1 }
          : { opacity: 0.01, y: 16, clipPath: 'inset(0 0 18% 0)' }
      }
      animate={
        reduced
          ? { opacity: 1 }
          : { opacity: 1, y: 0, clipPath: 'inset(0 0 0% 0)' }
      }
      transition={{
        duration: reduced ? 0.12 : duration,
        delay: reduced ? 0 : delay,
        ease: EASE_OUT_EXPO,
      }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

interface RevealItemProps {
  children: ReactNode
  index: number
  className?: string
}

/**
 * Staggered list/grid reveal that animates smoothly on arrival with capped stagger
 * and stays visible below the fold so fast scrolling never encounters blank gaps.
 */
export function RevealItem({ children, index, className }: RevealItemProps) {
  const reduced = useReducedMotion()
  const cappedDelay = Math.min(index, 9) * 0.032

  return (
    <motion.div
      initial={reduced ? { opacity: 1 } : { opacity: 0.01, y: 14 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={{
        duration: reduced ? 0.12 : 0.42,
        delay: reduced ? 0 : cappedDelay,
        ease: EASE_OUT_EXPO,
      }}
      className={className}
    >
      {children}
    </motion.div>
  )
}
