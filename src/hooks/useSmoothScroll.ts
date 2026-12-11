import { useEffect } from 'react'
import type Lenis from 'lenis'

let activeLenis: Lenis | null = null

export function smoothScrollToTop(immediate = false) {
  if (activeLenis) {
    activeLenis.scrollTo(0, { immediate })
    return
  }
  window.scrollTo({ top: 0, behavior: immediate ? 'instant' : 'smooth' })
}

export function smoothScrollToElement(elementId: string) {
  const el = document.getElementById(elementId)
  if (!el) return
  if (activeLenis) {
    activeLenis.scrollTo(el, { offset: -72, duration: 0.9 })
    return
  }
  el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export function useSmoothScroll() {
  useEffect(() => {
    if (typeof window === 'undefined') return
    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches
    if (prefersReduced || isCoarsePointer) return

    let disposed = false
    let lenisInstance: Lenis | null = null

    const init = () => {
      if (disposed) return
      void import('lenis').then(({ default: LenisCtor }) => {
        if (disposed) return
        lenisInstance = new LenisCtor({
          lerp: 0.1,
          smoothWheel: true,
          wheelMultiplier: 0.95,
          touchMultiplier: 1.1,
          autoRaf: true,
        })
        activeLenis = lenisInstance
      })
    }

    const timerId = window.setTimeout(init, 250)

    return () => {
      disposed = true
      window.clearTimeout(timerId)
      if (lenisInstance) {
        lenisInstance.destroy()
        if (activeLenis === lenisInstance) {
          activeLenis = null
        }
      }
    }
  }, [])
}
