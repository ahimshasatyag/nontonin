import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react'

export const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const
export const EASE_EXIT = [0.4, 0, 1, 1] as const

const CSS_EASE_OUT_EXPO = 'cubic-bezier(0.22, 1, 0.36, 1)'
const CSS_EASE_EXIT = 'cubic-bezier(0.4, 0, 1, 1)'

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

interface DirectionalState {
  visible: boolean
  hiddenY: number
}

/**
 * Bi-directional IntersectionObserver attached to a STATIC un-transformed wrapper.
 * Zero motion/react runtime cost: animates via GPU-only CSS transform + opacity.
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

function buildRevealStyle(
  visible: boolean,
  hiddenY: number,
  duration: number,
  delay: number,
): CSSProperties {
  return {
    opacity: visible ? 1 : 0,
    transform: visible ? 'translate3d(0, 0, 0)' : `translate3d(0, ${hiddenY}px, 0)`,
    transition: visible
      ? `opacity ${duration}s ${CSS_EASE_OUT_EXPO} ${delay}s, transform ${duration}s ${CSS_EASE_OUT_EXPO} ${delay}s`
      : `opacity 0.18s ${CSS_EASE_EXIT} 0s, transform 0.18s ${CSS_EASE_EXIT} 0s`,
  }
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

export function Reveal({
  children,
  delay = 0,
  duration = 0.48,
  y = 24,
  className,
  wrapperClassName,
  immediate = false,
}: RevealProps) {
  const reduced = prefersReducedMotion()
  const { ref, state } = useDirectionalScrollReveal(y, reduced || immediate)

  if (immediate || reduced) {
    return (
      <div className={wrapperClassName}>
        <div className={className}>{children}</div>
      </div>
    )
  }

  return (
    <div ref={ref} className={wrapperClassName}>
      <div
        style={buildRevealStyle(state.visible, state.hiddenY, duration, delay)}
        className={className}
      >
        {children}
    </div>
    </div >
  )
}

interface ApertureRevealProps {
  children: ReactNode
  delay?: number
  duration?: number
  className?: string
}

export function ApertureReveal({
  children,
  delay = 0,
  duration = 0.5,
  className,
}: ApertureRevealProps) {
  const reduced = prefersReducedMotion()
  const { ref, state } = useDirectionalScrollReveal(20, reduced)

  if (reduced) {
    return <div className={className}>{children}</div>
  }

  return (
        <div
          ref={ref}
          className={className ? `overflow-hidden ${className}` : 'overflow-hidden'}
        >
          <div style={buildRevealStyle(state.visible, state.hiddenY, duration, delay)}>
            {children}
        </div>
    </div>
  )
}

interface RevealItemProps {
  children: ReactNode
  index: number
  className?: string
  wrapperClassName?: string
}

export function RevealItem({
  children,
  index,
  className,
  wrapperClassName,
}: RevealItemProps) {
  const reduced = prefersReducedMotion()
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
    <div
        ref={ref}
        className={wrapperClassName ? `h-full ${wrapperClassName}` : 'h-full'}
      >
        <div
          style={buildRevealStyle(state.visible, state.hiddenY, 0.46, rowStagger)}
          className={className ? `h-full ${className}` : 'h-full'}
        >
          {children}
      </div>
    </div>
  )
}
