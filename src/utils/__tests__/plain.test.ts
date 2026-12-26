import { describe, expect, it } from 'vitest'
import type { MissionAssessment, ServiceErrorCode } from '@/services'
import { formatElapsed, plainError, plainReasons, plainVerdict, slopeWord } from '../plain'

const result = (over: Partial<MissionAssessment>) =>
  ({
    feasibility: 'feasible',
    returnMarginS: 3600,
    windowLimitedBy: 'sunset',
    violations: [],
    assumptionsUsed: { warningMarginMin: 30 },
    ...over,
  }) as MissionAssessment

/** Words that mean nothing to someone who has not planned a Mars mission. */
const JARGON = /\b(EVA|DTM|DEM|LTST|cells?|solar model|constraint|traversable|margin|parameter)\b|A\*/i

describe('plain wording', () => {
  it('says the verdict as a sentence, and never calls a walk safe', () => {
    expect(plainVerdict(result({}))).toBe('You would be back in time')
    expect(plainVerdict(result({ feasibility: 'infeasible', returnMarginS: -600 }))).toBe('Not enough time for this walk')
    // No route: time is not what is wrong.
    expect(plainVerdict(result({ feasibility: 'infeasible', returnMarginS: null }))).toBe('This plan does not work')
    expect(plainVerdict(result({ feasibility: 'infeasible', returnMarginS: 600 }))).toBe('This plan does not work')
    expect(plainVerdict(result({ feasibility: 'indeterminate', returnMarginS: null }))).toBe('Not enough data to tell')
  })

  it('explains every reason in words, says what to do, and keeps the exact finding', () => {
    const codes = ['INVALID_ASSUMPTION', 'MISSING_TERRAIN', 'NO_ROUTE', 'TERRAIN_SLOPE', 'MISSING_ROUTE', 'MISSING_SOLAR', 'STARTS_IN_DARKNESS', 'RETURN_MARGIN', 'LOW_MARGIN'] as const
    const reasons = plainReasons(
      result({ feasibility: 'infeasible', returnMarginS: -1080, violations: codes.map((code) => ({ code, severity: 'violation' as const, title: `Engine ${code}`, detail: 'exact detail' })) }),
    )
    expect(reasons).toHaveLength(codes.length)
    for (const r of reasons) {
      expect(`${r.title} ${r.text}`).not.toMatch(JARGON)
      expect(r.text.length).toBeLessThanOrEqual(120)
      expect(r.exact[0]).toMatch(/^Engine .*: exact detail$/)
    }
    expect(reasons.find((r) => r.code === 'RETURN_MARGIN')!.text).toContain('18 min')
  })

  it('tells one story once when sunset and the time limit are both missed, and keeps both findings', () => {
    const late = (title: string) => ({ code: 'RETURN_MARGIN' as const, severity: 'violation' as const, title, detail: 'x' })
    const reasons = plainReasons(result({ feasibility: 'infeasible', returnMarginS: -60, violations: [late('Sunset'), late('Limit')] }))
    expect(reasons).toHaveLength(1)
    expect(reasons[0]!.exact).toHaveLength(2)
  })

  it('does not say the walk is late when the time to spare is only unknown', () => {
    const [r] = plainReasons(result({ feasibility: 'indeterminate', returnMarginS: null, violations: [{ code: 'RETURN_MARGIN', severity: 'unknown', title: 'T', detail: 'D' }] }))
    expect(r!.title).toBe('Time to spare is unknown')
  })

  it('has words for every service error', () => {
    const codes: ServiceErrorCode[] = ['NO_COVERAGE', 'NO_DATA', 'NO_ROUTE', 'UNSUPPORTED_SLOPE', 'INVALID_INPUT', 'TIMEOUT', 'MODEL_UNAVAILABLE', 'DATA_UNAVAILABLE', 'NOT_IMPLEMENTED']
    for (const c of codes) expect(plainError(c)).not.toMatch(JARGON)
  })

  it('puts slope and elapsed time in words', () => {
    expect([0, 4.9, 5, 9.9, 10, 14.9, 15, 40].map(slopeWord)).toEqual(['gentle', 'gentle', 'sloping', 'sloping', 'steep', 'steep', 'very steep', 'very steep'])
    expect(formatElapsed(0)).toBe('at the start')
    expect(formatElapsed(300)).toBe('5 min in')
    expect(formatElapsed(-1800)).toBe('30 min before the start')
  })
})
