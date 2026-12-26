import { describe, expect, it } from 'vitest'
import { detentHeights, settleDetent } from '../sheetDetents'

const heights = { peek: 74, half: 400, full: 740 }

describe('settleDetent', () => {
  it('goes to the nearest rest when let go still', () => {
    expect(settleDetent(380, 0, heights)).toBe('half')
    expect(settleDetent(200, 0, heights)).toBe('peek')
    expect(settleDetent(600, 0, heights)).toBe('full')
  })
  it('carries a flick on in its direction', () => {
    expect(settleDetent(380, 0.6, heights)).toBe('full')
    expect(settleDetent(380, -0.6, heights)).toBe('peek')
    expect(settleDetent(90, -0.6, heights)).toBe('peek')
  })
  it('clamps drags and flicks past either end', () => {
    expect(settleDetent(-50, -3, heights)).toBe('peek')
    expect(settleDetent(2000, 3, heights)).toBe('full')
  })
  it('keeps the rests in order on any stage', () => {
    for (const stage of [320, 480, 600, 900]) {
      const h = detentHeights(stage)
      expect(h.peek).toBeLessThan(h.half)
      expect(h.half).toBeLessThan(h.full)
      expect(h.full).toBeLessThan(stage)
    }
  })
  it('leaves room at half for the verdict, and for a pending choice, on a short phone', () => {
    expect(detentHeights(430).half).toBe(250)
    expect(detentHeights(430, true).half).toBe(330)
    expect(detentHeights(620).half).toBeCloseTo(620 * 0.52)
  })
})
