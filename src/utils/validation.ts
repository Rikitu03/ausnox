import {
  ASSUMPTION_LIMITS,
  type CellValidity,
  type GridCoord,
  type MissionConfig,
  type TerrainSample,
  type TerrainService,
} from '@/services/contracts'

export interface ValidationIssue {
  field: 'habitat' | 'destination' | 'stops' | 'assumptions'
  message: string
}

/** Plain-language reason a point cannot be used, or null when it can. */
export function validityIssue(validity: CellValidity): string | null {
  switch (validity) {
    case 'valid':
      return null
    case 'slope-unknown':
      return 'The slope here is unknown'
    case 'outside-coverage':
      return 'This is outside the mapped area'
    case 'nodata':
      return 'There is no ground data here'
    case 'unavailable':
      return 'Ground data has not loaded'
  }
}

/** Why a placement is refused: missing data, or measured slope above the mission limit. */
export type PlacementProblem = Exclude<CellValidity, 'valid'> | 'too-steep'

export type PlacementCheck =
  | { ok: true; sample: TerrainSample }
  | { ok: false; problem: PlacementProblem; sample: TerrainSample }

/**
 * A mission point must sit on a cell with measured elevation and known slope at or below the slope
 * limit (the routing engine rejects any other endpoint). Never adjusts the point.
 */
export function checkPlacement(terrain: TerrainService, point: GridCoord, maxSlopeDeg: number): PlacementCheck {
  const sample = terrain.sample(point)
  if (sample.validity !== 'valid') return { ok: false, problem: sample.validity, sample }
  if (!(sample.slopeDeg !== null && sample.slopeDeg <= maxSlopeDeg)) return { ok: false, problem: 'too-steep', sample }
  return { ok: true, sample }
}

export function placementIssue(problem: PlacementProblem, slopeDeg: number | null, maxSlopeDeg: number): string {
  if (problem === 'too-steep') {
    return `Too steep: ${slopeDeg !== null ? slopeDeg.toFixed(1) : '?'}°. Your limit is ${maxSlopeDeg}°`
  }
  return validityIssue(problem)!
}

const inRange = (v: number, limit: { min: number; max: number }) => Number.isFinite(v) && v >= limit.min && v <= limit.max

const sameCell = (a: TerrainSample, b: TerrainSample) =>
  a.cell !== null && b.cell !== null && a.cell.col === b.cell.col && a.cell.row === b.cell.row

/** Everything that must hold before a mission calculation is requested. */
export function validateMission(config: MissionConfig, terrain: TerrainService): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  if (!config.habitat) issues.push({ field: 'habitat', message: 'Set a habitat location' })
  else {
    const issue = validityIssue(terrain.sample(config.habitat.position).validity)
    if (issue) issues.push({ field: 'habitat', message: `Habitat: ${issue}` })
  }
  if (!config.destination) issues.push({ field: 'destination', message: 'Set a destination' })
  else {
    const issue = validityIssue(terrain.sample(config.destination.position).validity)
    if (issue) issues.push({ field: 'destination', message: `Destination: ${issue}` })
    if (!inRange(config.destination.durationMin, ASSUMPTION_LIMITS.stopDurationMin)) {
      issues.push({ field: 'destination', message: 'Science time at the destination must be 0 to 240 min' })
    }
  }
  if (config.habitat && config.destination) {
    const a = terrain.sample(config.habitat.position)
    const b = terrain.sample(config.destination.position)
    if (sameCell(a, b)) issues.push({ field: 'destination', message: 'Habitat and destination are the same spot' })
  }
  for (const stop of config.stops) {
    const issue = validityIssue(terrain.sample(stop.position).validity)
    if (issue) issues.push({ field: 'stops', message: `${stop.label}: ${issue}` })
    if (!inRange(stop.durationMin, ASSUMPTION_LIMITS.stopDurationMin)) {
      issues.push({ field: 'stops', message: `${stop.label}: science time must be 0 to 240 min` })
    }
  }
  const a = config.assumptions
  if (!inRange(a.walkingSpeedMps, ASSUMPTION_LIMITS.walkingSpeedMps)) {
    issues.push({ field: 'assumptions', message: 'Walking speed must be 0.1 to 2 m/s' })
  }
  if (!inRange(a.maxSlopeDeg, ASSUMPTION_LIMITS.maxSlopeDeg)) {
    issues.push({ field: 'assumptions', message: 'Steepest slope allowed must be 2 to 30°' })
  }
  if (!inRange(a.reserveMin, ASSUMPTION_LIMITS.reserveMin)) {
    issues.push({ field: 'assumptions', message: 'Reserve must be 0 to 180 min' })
  }
  if (!inRange(a.startLtstHours, ASSUMPTION_LIMITS.startLtstHours)) {
    issues.push({ field: 'assumptions', message: 'Start time must be between 00:00 and 23:45' })
  }
  if (a.maxEvaEnabled && !inRange(a.maxEvaHours, ASSUMPTION_LIMITS.maxEvaHours)) {
    issues.push({ field: 'assumptions', message: 'Longest time outside must be 1 to 12 h' })
  }
  if (!inRange(a.warningMarginMin, ASSUMPTION_LIMITS.warningMarginMin)) {
    issues.push({ field: 'assumptions', message: 'Warning level must be 0 to 120 min' })
  }
  return issues
}
