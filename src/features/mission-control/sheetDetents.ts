import type { Detent } from '@/stores/uiStore'

const ORDER: Detent[] = ['peek', 'half', 'full']
const PEEK_PX = 74
const HALF = 0.52
/** Half is a little taller while a location needs a decision, so the choice shows whole. */
const DECIDING = 0.6
const FULL = 0.88
/** What half needs on a short phone: the tabs with the whole verdict, or with a pending choice and its buttons. */
const HALF_MIN_PX = 250
const DECIDING_MIN_PX = 330

/** Height of the sheet at a rest, as CSS. */
export function detentHeight(detent: Detent, deciding = false): string {
  if (detent === 'peek') return `${PEEK_PX}px`
  if (detent === 'full') return `${FULL * 100}%`
  return deciding ? `max(${DECIDING * 100}%, ${DECIDING_MIN_PX}px)` : `max(${HALF * 100}%, ${HALF_MIN_PX}px)`
}

export function detentHeights(stagePx: number, deciding = false): Record<Detent, number> {
  const half = deciding ? Math.max(stagePx * DECIDING, DECIDING_MIN_PX) : Math.max(stagePx * HALF, HALF_MIN_PX)
  return { peek: PEEK_PX, half, full: stagePx * FULL }
}

/** How far ahead of the finger a flick counts, in ms of its own speed. */
const CARRY_MS = 400

/** Where a sheet let go at `heightPx` comes to rest. Upward speed is positive. */
export function settleDetent(heightPx: number, velocityPxPerMs: number, heights: Record<Detent, number>): Detent {
  const aim = heightPx + velocityPxPerMs * CARRY_MS
  return ORDER.reduce((best, d) => (Math.abs(heights[d] - aim) < Math.abs(heights[best] - aim) ? d : best))
}
