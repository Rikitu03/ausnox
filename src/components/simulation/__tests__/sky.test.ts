import { describe, expect, it } from 'vitest'
import { MARS_HOUR_SECONDS, type MissionAssessment, type SolarDay } from '@/services'
import { skyGradient, stripBlocks, sunAt } from '../sky'

const day: SolarDay = { scenarioId: 's', sunriseLtstHours: 5.83, sunsetLtstHours: 18.16, lsDeg: null, solLabel: 'Sol', mars24Validated: true, approximations: [] }

/** The sample mission: 100 minutes long, 30 min reserve, 7 h 14 min to spare. */
function assessment(over: Partial<MissionAssessment> = {}): MissionAssessment {
  const min = 60
  const phase = (kind: MissionAssessment['phases'][number]['kind'], a: number, b: number) => ({
    kind, label: kind, startS: a * min, endS: b * min, fromDistanceM: null, toDistanceM: null,
  })
  return {
    feasibility: 'feasible',
    phases: [phase('travel-outbound', 0, 15), phase('science', 15, 35), phase('travel-outbound', 35, 46), phase('science', 46, 76), phase('travel-return', 76, 100)],
    totalMissionS: 100 * min,
    reserveS: 30 * min,
    windowEndS: (100 + 434 + 30) * min,
    returnMarginS: 434 * min,
    ...over,
  } as MissionAssessment
}

describe('sunAt', () => {
  it('sits on the horizon at sunrise and sunset and peaks halfway', () => {
    expect(sunAt(day, 5.83)).toMatchObject({ y: 0, up: true })
    expect(sunAt(day, 18.16).y).toBeCloseTo(0)
    expect(sunAt(day, (5.83 + 18.16) / 2).y).toBeCloseTo(1)
    expect(sunAt(day, 12).x).toBe(0.5)
  })
  it('is down at night', () => {
    expect(sunAt(day, 3)).toMatchObject({ y: 0, up: false })
    expect(sunAt(day, 22).up).toBe(false)
  })
})

describe('skyGradient', () => {
  it('keeps its stops in order, even for a very short day', () => {
    for (const d of [day, { ...day, sunriseLtstHours: 11.5, sunsetLtstHours: 12.5 }, { ...day, sunriseLtstHours: 0.5, sunsetLtstHours: 23.5 }]) {
      const stops = [...skyGradient(d).matchAll(/ (-?[\d.]+)%/g)].map((m) => Number(m[1]))
      expect(stops.length).toBeGreaterThan(6)
      expect(stops).toEqual([...stops].sort((a, b) => a - b))
      expect(Math.min(...stops)).toBeGreaterThanOrEqual(0)
      expect(Math.max(...stops)).toBeLessThanOrEqual(100)
    }
  })
})

describe('stripBlocks', () => {
  it('lays out the walk, the spare time and the reserve', () => {
    const blocks = stripBlocks(assessment(), 9)
    expect(blocks.map((b) => b.kind)).toEqual(['out', 'science', 'out', 'science', 'return', 'margin', 'reserve'])
    expect(blocks[0]!.left).toBeCloseTo(9 / 24)
    expect(blocks[5]!.label).toBe('7 h 14 min to spare')
    expect(blocks[5]!.width).toBeCloseTo((434 * 60) / MARS_HOUR_SECONDS / 24)
  })
  it('shows an overrun, never spare time, when the plan does not fit', () => {
    const blocks = stripBlocks(assessment({ windowEndS: 110 * 60, returnMarginS: -20 * 60 }), 9)
    expect(blocks.map((b) => b.kind)).not.toContain('margin')
    expect(blocks.find((b) => b.kind === 'overrun')).toMatchObject({ label: 'short by 20 min' })
  })
  it('stays inside the strip when the plan runs past midnight', () => {
    for (const start of [9, 18, 23.5]) {
      for (const b of stripBlocks(assessment({ totalMissionS: 10 * 3600, windowEndS: -600, returnMarginS: -11 * 3600 }), start)) {
        expect(b.width).toBeGreaterThanOrEqual(0)
        expect(b.left).toBeGreaterThanOrEqual(0)
        expect(b.left + b.width).toBeLessThanOrEqual(1 + 1e-9)
      }
    }
  })
  it('claims neither spare time nor overrun when the margin is unknown', () => {
    const kinds = stripBlocks(assessment({ returnMarginS: null, windowEndS: null }), 9).map((b) => b.kind)
    expect(kinds).toEqual(['out', 'science', 'out', 'science', 'return'])
  })
})
