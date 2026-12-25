import { useLayoutEffect, useRef } from 'react'
import { isRevealing } from '@/stores/uiStore'
import { tween } from '@/utils/motion'

/**
 * A figure that moves to its new value. Only the drawing moves: the accessible text is the final value from
 * the first render, so nothing is read out halfway. Unknown values are shown as unknown at once.
 */
export function SettlingNumber({ value, format }: { value: number | null; format: (v: number | null) => string }) {
  const drawn = useRef<HTMLSpanElement>(null)
  const at = useRef<number | null>(null)
  useLayoutEffect(() => {
    const el = drawn.current!
    const revealing = isRevealing()
    const from = at.current ?? (revealing ? 0 : null)
    at.current = value
    // An earlier move may have drawn over what React rendered, so the figure is always put right first.
    el.textContent = format(value)
    if (value === null || from === null || from === value) return
    return tween(revealing ? 1300 : 400, (t) => {
      at.current = from + (value - from) * t
      el.textContent = format(at.current)
    })
  }, [value, format])
  return (
    <>
      <span className="sr-only">{format(value)}</span>
      <span ref={drawn} aria-hidden>
        {format(value)}
      </span>
    </>
  )
}
