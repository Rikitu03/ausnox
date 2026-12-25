import { MARS_HOUR_SECONDS, type MissionAssessment, type SolarDay } from '@/services'
import { formatDuration } from '@/utils/format'

/*
 * Geometry of the daylight strip. Everything is a fraction of one sol, midnight to midnight, and comes
 * from the modelled day and the assessment. Colours are decorative; positions are not.
 */

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const pct = (hours: number) => `${(clamp01(hours / 24) * 100).toFixed(2)}%`

/** Night, blue dawn, butterscotch day, blue dusk, night: the order of colours seen from the surface of Mars. */
export function skyGradient(day: SolarDay): string {
  const { sunriseLtstHours: rise, sunsetLtstHours: set } = day
  const half = (set - rise) / 2
  // Bands narrow on a short day so the stops never cross.
  const inside = (h: number) => Math.min(h, half * (h / 3.2))
  const stops: [string, number][] = [
    ['#161c33', 0],
    ['#161c33', rise - 1.75],
    ['#34507a', rise - 0.7],
    ['#86abc4', rise],
    ['#d9c3a2', rise + inside(1)],
    ['#dfb27c', rise + inside(2.8)],
    ['#e4bc8a', rise + half],
    ['#dfb27c', set - inside(2.8)],
    ['#d3bfa2', set - inside(1.2)],
    ['#7eabc9', set - inside(0.2)],
    ['#33547f', set + 0.7],
    ['#161c33', set + 1.75],
    ['#161c33', 24],
  ]
  return `linear-gradient(90deg, ${stops.map(([c, h]) => `${c} ${pct(h)}`).join(', ')})`
}

/** Where to draw the sun. `y` is an even arc between sunrise and sunset: a time indicator, not solar elevation. */
export function sunAt(day: SolarDay, ltstHours: number): { x: number; y: number; up: boolean } {
  const t = (ltstHours - day.sunriseLtstHours) / (day.sunsetLtstHours - day.sunriseLtstHours)
  const up = t >= 0 && t <= 1
  return { x: clamp01(ltstHours / 24), y: up ? 4 * t * (1 - t) : 0, up }
}

export interface StripBlock {
  kind: 'out' | 'science' | 'return' | 'margin' | 'overrun' | 'reserve'
  /** Fractions of the sol, always inside 0 to 1. */
  left: number
  width: number
  label?: string
}

const KIND = { 'travel-outbound': 'out', science: 'science', 'travel-return': 'return' } as const

/** The plan as blocks: walking and science, then either time to spare or an overrun, then the reserve. */
export function stripBlocks(a: MissionAssessment, startLtstHours: number): StripBlock[] {
  const at = (s: number) => clamp01((startLtstHours + s / MARS_HOUR_SECONDS) / 24)
  const block = (kind: StripBlock['kind'], fromS: number, toS: number, label?: string): StripBlock => ({
    kind,
    left: at(fromS),
    width: Math.max(0, at(toS) - at(fromS)),
    ...(label ? { label } : {}),
  })
  const blocks = a.phases.map((p) => block(KIND[p.kind], p.startS, p.endS))
  if (a.returnMarginS === null || a.windowEndS === null || a.totalMissionS === null) return blocks
  const deadlineS = a.windowEndS - a.reserveS
  if (a.returnMarginS >= 0) blocks.push(block('margin', a.totalMissionS, deadlineS, `${formatDuration(a.returnMarginS)} to spare`))
  else blocks.push(block('overrun', Math.max(0, deadlineS), a.totalMissionS, `short by ${formatDuration(-a.returnMarginS)}`))
  if (a.reserveS > 0) blocks.push(block('reserve', deadlineS, a.windowEndS))
  return blocks
}
