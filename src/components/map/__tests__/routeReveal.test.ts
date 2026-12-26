import { describe, expect, it } from 'vitest'
import { partialPath } from '../routeReveal'

const elbow: [number, number][] = [[0, 0], [10, 0], [10, 10]]

describe('partialPath', () => {
  it('starts at the first point and ends as the original line', () => {
    expect(partialPath(elbow, 0)).toEqual([[0, 0]])
    expect(partialPath(elbow, 1)).toEqual(elbow)
  })
  it('measures along the line, not by point count', () => {
    expect(partialPath(elbow, 0.5).at(-1)).toEqual([10, 0])
    expect(partialPath(elbow, 0.75)).toEqual([[0, 0], [10, 0], [10, 5]])
  })
  it('copes with repeated points, one point and none', () => {
    for (const f of [0, 0.3, 1]) {
      const path = partialPath([[1, 1], [1, 1], [3, 1]] as [number, number][], f)
      expect(path.flat().every(Number.isFinite)).toBe(true)
      expect(partialPath([[4, 5]] as [number, number][], f)).toEqual([[4, 5]])
      expect(partialPath([], f)).toEqual([])
    }
  })
})
