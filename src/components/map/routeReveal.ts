/** The first `fraction` of a line, measured along it. The last point falls between two vertices when it must. */
export function partialPath<T extends readonly [number, number]>(path: T[], fraction: number): [number, number][] {
  const points = path.map(([a, b]): [number, number] => [a, b])
  if (fraction >= 1 || points.length < 2) return points
  const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i]![0], p[1] - points[i]![1]))
  let left = Math.max(0, fraction) * lengths.reduce((a, b) => a + b, 0)
  const out: [number, number][] = [points[0]!]
  for (let i = 0; i < lengths.length && left > 0; i++) {
    const [from, to, length] = [points[i]!, points[i + 1]!, lengths[i]!]
    const k = length > 0 ? Math.min(1, left / length) : 1
    out.push([from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k])
    left -= length
  }
  return out
}
