/**
 * Everyday words for what the engine reports. The engine and the adapters keep their exact titles and
 * details; screens lead with these and keep the exact finding one tap away.
 */
import type { MissionAssessment, ServiceErrorCode } from '@/services'
import { formatDuration } from './format'

type Violation = MissionAssessment['violations'][number]

/** The verdict as a sentence. It is always shown with "… under selected assumptions" beside it. */
export function plainVerdict(a: MissionAssessment): string {
  if (a.feasibility === 'feasible') return 'You would be back in time'
  if (a.feasibility === 'indeterminate') return 'Not enough data to tell'
  return a.returnMarginS !== null && a.returnMarginS < 0 ? 'Not enough time for this walk' : 'This plan does not work'
}

function wording(v: Violation, a: MissionAssessment): [title: string, text: string] {
  const sunset = a.windowLimitedBy !== 'max-eva'
  switch (v.code) {
    case 'RETURN_MARGIN':
      if (v.severity === 'unknown') return ['Time to spare is unknown', 'Something needed to work it out is missing.']
      return [
        'Not enough time to return',
        `${a.returnMarginS !== null && a.returnMarginS < 0 ? `You are ${formatDuration(-a.returnMarginS)} short. ` : ''}Try shorter stops${sunset ? ', an earlier start' : ''} or a closer place.`,
      ]
    case 'LOW_MARGIN':
      return [
        'Cutting it close',
        `${a.returnMarginS !== null ? `Only ${formatDuration(a.returnMarginS)} to spare. ` : ''}Your warning level is ${a.assumptionsUsed.warningMarginMin} min.`,
      ]
    case 'STARTS_IN_DARKNESS':
      return ['The walk starts in the dark', 'Pick a start time between sunrise and sunset.']
    case 'TERRAIN_SLOPE':
      return ['The ground is too steep', 'Every way there is steeper than you allow. Pick another spot or allow steeper ground.']
    case 'NO_ROUTE':
      return ['There is no way there', 'Ground without data lies in between. Pick another spot.']
    case 'MISSING_ROUTE':
      return ['There is no route yet', 'Set a habitat and a destination, then calculate again.']
    case 'MISSING_TERRAIN':
      return ['Ground data is missing or unchecked', 'Ausnox does not guess, so there is no verdict.']
    case 'MISSING_SOLAR':
      return ['Daylight is unknown', 'Without sunrise and sunset times there is no deadline to plan for.']
    case 'INVALID_ASSUMPTION':
      return ['One of your settings does not work', 'Check speed, slope, reserve and start time in Setup.']
  }
}

export interface Reason {
  code: Violation['code']
  severity: Violation['severity']
  title: string
  text: string
  /** The engine's own words, one entry per finding behind this reason. */
  exact: string[]
}

/** One entry per reason: a walk late for both sunset and the time limit is one story with two findings. */
export function plainReasons(a: MissionAssessment): Reason[] {
  const reasons: Reason[] = []
  for (const v of a.violations) {
    const exact = `${v.title}: ${v.detail}`
    const same = reasons.find((r) => r.code === v.code && r.severity === v.severity)
    if (same) {
      same.exact.push(exact)
      continue
    }
    const [title, text] = wording(v, a)
    reasons.push({ code: v.code, severity: v.severity, title, text, exact: [exact] })
  }
  return reasons
}

export function plainError(code: ServiceErrorCode): string {
  switch (code) {
    case 'NO_COVERAGE':
      return 'A spot is outside the mapped area. Move it inside the dashed line.'
    case 'NO_DATA':
      return 'A spot has no ground data. Pick another one.'
    case 'NO_ROUTE':
      return 'Ground without data lies in between. Pick another spot.'
    case 'UNSUPPORTED_SLOPE':
      return 'The ground is steeper than you allow. Pick another spot or allow steeper ground.'
    case 'INVALID_INPUT':
      return 'One of your settings does not work. Check them in Setup.'
    case 'TIMEOUT':
      return 'It took too long. Try again, or pick a closer place.'
    case 'MODEL_UNAVAILABLE':
      return 'Part of the calculation could not run. Try again.'
    case 'DATA_UNAVAILABLE':
      return 'The data did not load. Check your connection and try again.'
    case 'NOT_IMPLEMENTED':
      return 'This is not available here.'
  }
}

/** Same bands as the slope colours on the map. */
export const slopeWord = (deg: number) => (deg < 5 ? 'gentle' : deg < 10 ? 'sloping' : deg < 15 ? 'steep' : 'very steep')

/** Time since the walk began, in place of a "T+" clock. */
export function formatElapsed(seconds: number): string {
  const s = Math.round(seconds / 60) * 60
  return s === 0 ? 'at the start' : s < 0 ? `${formatDuration(-s)} before the start` : `${formatDuration(s)} in`
}
