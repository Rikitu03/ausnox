import { describe, expect, it } from 'vitest'
import { contrast, PALETTES, type PaletteName, type Theme } from '../palette'

const themes = Object.keys(PALETTES) as Theme[]
const pairs = (texts: PaletteName[], grounds: PaletteName[]) =>
  themes.flatMap((theme) => texts.flatMap((t) => grounds.map((g) => [theme, t, g] as const)))

describe('palette', () => {
  it('computes the WCAG ratio', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrast('#777777', '#777777')).toBe(1)
  })

  it('has a dark and a light theme, neither of them glaring', () => {
    expect(themes).toEqual(['dark', 'light'])
    // Pure white against the lightest surface: the light theme stays a clear step below a white page.
    for (const g of ['ground', 'panel', 'well'] as const) {
      expect(contrast(PALETTES.light[g], '#ffffff')).toBeGreaterThan(1.2)
      expect(contrast(PALETTES.dark[g], '#ffffff')).toBeGreaterThan(12)
    }
  })

  it.each([
    ...pairs(['ink', 'ink2', 'ink3', 'dusk', 'hematite', 'ok', 'bad', 'warn'], ['ground', 'panel', 'well']),
    ...pairs(['ink', 'ink2', 'warn'], ['notice']),
    ...pairs(['panel'], ['ink', 'dusk', 'hematite']),
  ])('%s: %s is readable on %s', (theme, text, ground) => {
    expect(contrast(PALETTES[theme][text], PALETTES[theme][ground])).toBeGreaterThanOrEqual(4.5)
  })

  it('draws control outlines at 3:1 or better', () => {
    for (const t of themes) for (const g of ['ground', 'panel', 'well'] as const) expect(contrast(PALETTES[t].edge, PALETTES[t][g])).toBeGreaterThanOrEqual(3)
  })

  it('keeps routes and markers clear of the halo drawn round them on the map', () => {
    for (const t of themes) for (const c of ['dusk', 'ink', 'hematite'] as const) expect(contrast(PALETTES[t][c], PALETTES[t].halo)).toBeGreaterThanOrEqual(4.5)
  })
})
