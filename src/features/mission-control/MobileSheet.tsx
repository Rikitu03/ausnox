import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react'
import { useUiStore } from '@/stores/uiStore'
import { detentHeights, settleDetent } from './sheetDetents'

/** Movement under this is a tap on whatever is there. */
const SLOP_PX = 6

/**
 * Top of the sheet: a handle and the tab row, both of which drag it. The handle is also a button, so the
 * keyboard and a plain tap step through the same rests.
 */
export function SheetGrip({ controlId, children }: { controlId: string; children: ReactNode }) {
  const detent = useUiStore((s) => s.detent)
  const setDetent = useUiStore((s) => s.setDetent)
  const justDragged = useRef(false)
  const stop = useRef(() => {})
  useEffect(() => () => stop.current(), [])

  // Movement is followed on the window: a quick mouse leaves this strip before the slop is passed, and
  // capturing the pointer from the start would take plain clicks away from the tabs.
  const down = (e: PointerEvent<HTMLDivElement>) => {
    stop.current()
    justDragged.current = false
    const sheet = e.currentTarget.closest<HTMLElement>('.sheet')
    const stage = e.currentTarget.closest<HTMLElement>('.stage')
    if (!sheet || !stage || !e.isPrimary || e.button !== 0) return
    const { pointerId, clientY: startY } = e
    const startHeight = sheet.offsetHeight
    const heights = detentHeights(stage.clientHeight)
    let last = { y: startY, at: e.timeStamp }
    let velocity = 0
    let moved = false

    const onMove = (m: globalThis.PointerEvent) => {
      if (m.pointerId !== pointerId) return
      if (!moved && Math.abs(m.clientY - startY) < SLOP_PX) return
      moved = true
      stage.dataset.dragging = ''
      const dt = m.timeStamp - last.at
      if (dt > 0) velocity = 0.6 * ((last.y - m.clientY) / dt) + 0.4 * velocity
      last = { y: m.clientY, at: m.timeStamp }
      stage.style.setProperty('--drag', `${Math.min(heights.full, Math.max(heights.peek, startHeight + startY - m.clientY))}px`)
    }
    const onEnd = (u: globalThis.PointerEvent) => {
      if (u.pointerId !== pointerId) return
      stop.current()
      if (!moved) return
      justDragged.current = true
      // A finger that stops before lifting is not flicking.
      if (u.timeStamp - last.at > 80) velocity = 0
      if (u.type === 'pointerup') setDetent(settleDetent(startHeight + startY - u.clientY, velocity, heights))
    }
    stop.current = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onEnd)
      window.removeEventListener('pointercancel', onEnd)
      delete stage.dataset.dragging
      stage.style.removeProperty('--drag')
      stop.current = () => {}
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onEnd)
    window.addEventListener('pointercancel', onEnd)
  }

  return (
    <div
      className="sheet-grip"
      onPointerDown={down}
      onClickCapture={(e) => {
        if (!justDragged.current) return
        justDragged.current = false
        e.preventDefault()
        e.stopPropagation()
      }}
    >
      <button
        type="button"
        id={controlId}
        className="sheet-handle"
        aria-label={detent === 'full' ? 'Collapse mission panel' : 'Expand mission panel'}
        aria-expanded={detent !== 'peek'}
        aria-controls="dock-pages"
        onClick={() => setDetent(detent === 'peek' ? 'half' : detent === 'half' ? 'full' : 'peek')}
      />
      {children}
    </div>
  )
}
