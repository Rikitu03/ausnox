/**
 * The Mars sky palettes. Dark is the sky an hour after sunset: indigo ground, warm pale text, the blue that
 * sits round the low sun for anything selected. Light is an overcast noon, toned well below white.
 *
 * Tailwind reads the same values from `src/index.css`; a test keeps the two equal. Import from here only
 * where CSS cannot reach: Leaflet paths, Three.js materials and chart strokes.
 */
export type Theme = 'dark' | 'light'

export type PaletteName =
  | 'ground' | 'panel' | 'well' | 'ink' | 'ink2' | 'ink3' | 'line' | 'edge'
  | 'dusk' | 'hematite' | 'notice' | 'ok' | 'bad' | 'warn' | 'halo' | 'sand'

export type Palette = Record<PaletteName, string>

export const PALETTES: Record<Theme, Palette> = {
  dark: {
    ground: '#171c2e',
    panel: '#20273d',
    well: '#2b334d',
    ink: '#ece6dc',
    ink2: '#b9bccb',
    ink3: '#9ca2b8',
    line: '#2e3650',
    /** Outline of inputs and switches, at least 3:1 against the surfaces they sit on. */
    edge: '#7a84a3',
    dusk: '#8fbdec',
    hematite: '#ec9c66',
    notice: '#3b3027',
    ok: '#79cfa1',
    bad: '#f7968a',
    warn: '#e6bd6a',
    /** Drawn round routes and markers, so they read on any relief or imagery. */
    halo: '#11162a',
    /** Around the terrain, where there is no map: 2D surround and 3D sky. */
    sand: '#2c3247',
  },
  light: {
    ground: '#d3d8d8',
    panel: '#e3e7e6',
    well: '#c3cac9',
    ink: '#1a2233',
    ink2: '#3d465a',
    ink3: '#4a5367',
    line: '#bfc7c6',
    edge: '#667080',
    dusk: '#184f91',
    hematite: '#8a3d0e',
    notice: '#ecd9b8',
    ok: '#125a37',
    bad: '#952217',
    warn: '#634200',
    halo: '#ffffff',
    sand: '#c2a989',
  },
}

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
