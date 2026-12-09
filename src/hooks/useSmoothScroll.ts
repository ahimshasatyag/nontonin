import { useEffect } from 'react'
import Lenis from 'lenis'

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
    if (prefersReduced) return

    const lenis = new Lenis({
      lerp: 0.1,
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.1,
      autoRaf: true,
    })
    activeLenis = lenis

    return () => {
      lenis.destroy()
      if (activeLenis === lenis) {
        activeLenis = null
      }
    }
  }, [])
}
