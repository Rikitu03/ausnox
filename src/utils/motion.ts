export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Runs `onFrame` from 0 to 1 with a settling curve. Under reduced motion it goes straight to 1. Returns a cancel. */
export function tween(ms: number, onFrame: (t: number) => void, onDone?: () => void): () => void {
  if (prefersReducedMotion()) {
    onFrame(1)
    onDone?.()
    return () => {}
  }
  const from = performance.now()
  let raf = requestAnimationFrame(function step(now) {
    const t = Math.min(1, Math.max(0, (now - from) / ms))
    onFrame(t === 1 ? 1 : 1 - (1 - t) ** 3)
    if (t < 1) raf = requestAnimationFrame(step)
    else onDone?.()
  })
  return () => cancelAnimationFrame(raf)
}
