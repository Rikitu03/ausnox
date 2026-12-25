/**
 * The Mars sky palette: butterscotch by day, blue around the low sun, indigo at night.
 *
 * Tailwind reads the same values from `src/index.css`; a test keeps the two equal. Import from here only
 * where CSS cannot reach: Leaflet paths, Three.js materials and chart strokes.
 */
export const PALETTE = {
  ground: '#e9ecea',
  panel: '#f8f9f7',
  well: '#dce1df',
  ink: '#1a2233',
  ink2: '#4a5366',
  ink3: '#5b6475',
  line: '#d5dad8',
  /** Outline of inputs and switches, at least 3:1 against the surfaces they sit on. */
  edge: '#78828e',
  dusk: '#1f5fa8',
  hematite: '#a94f16',
  butter: '#dfb27c',
  sand: '#cdb08b',
  notice: '#f6e6cd',
  ok: '#1b7148',
  bad: '#ad2b20',
  warn: '#7a5200',
  night: '#161c33',
} as const

export type PaletteName = keyof typeof PALETTE

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG 2 contrast ratio between two six-digit hex colours. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}
