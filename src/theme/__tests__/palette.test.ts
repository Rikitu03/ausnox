import { describe, expect, it } from 'vitest'
import { contrast, PALETTE, type PaletteName } from '../palette'

const pairs = (texts: PaletteName[], grounds: PaletteName[]) => texts.flatMap((t) => grounds.map((g) => [t, g] as const))

describe('palette', () => {
  it('computes the WCAG ratio', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrast('#777777', '#777777')).toBe(1)
  })

  it.each([
    ...pairs(['ink', 'ink2', 'ink3', 'dusk', 'hematite', 'ok', 'bad', 'warn'], ['ground', 'panel']),
    ...pairs(['ink', 'ink2'], ['notice', 'well']),
    ...pairs(['panel'], ['ink', 'dusk', 'hematite', 'night']),
  ])('%s is readable on %s', (text, ground) => {
    expect(contrast(PALETTE[text], PALETTE[ground])).toBeGreaterThanOrEqual(4.5)
  })

  it('draws control outlines at 3:1 or better', () => {
    for (const g of ['ground', 'panel'] as const) expect(contrast(PALETTE.edge, PALETTE[g])).toBeGreaterThanOrEqual(3)
  })
})
