import { useLayoutEffect, useRef, type CSSProperties, type PointerEvent } from 'react'
import { useActiveResults } from '@/hooks/useActiveResults'
import { useSimulationSnapshot } from '@/hooks/useSimulation'
import { useSolarDay } from '@/hooks/useSolarDay'
import { MARS_HOUR_SECONDS } from '@/services'
import { useMissionStore } from '@/stores/missionStore'
import { useSimStore } from '@/stores/simStore'
import { isRevealing } from '@/stores/uiStore'
import { cn } from '@/utils/cn'
import { formatLtst } from '@/utils/format'
import { formatElapsed } from '@/utils/plain'
import { skyGradient, stripBlocks, sunAt, type StripBlock } from './sky'

const BLOCK_STYLE: Record<StripBlock['kind'], string> = {
  out: 'bg-out',
  science: 'bg-science',
  return: 'bg-ret',
  margin: 'strip-margin bg-surface/90',
  overrun: 'strip-overrun bg-bad',
  reserve: 'hatch bg-surface/80',
}

const percent = (fraction: number) => `${fraction * 100}%`

/**
 * One sol from midnight to midnight, and the Ausnox signature: the Martian sky from the modelled day, the
 * sun on its arc, the walk laid over it, and the time left before the deadline drawn as a block you can see.
 * Clicking or dragging moves the simulated clock; a range input does the same from the keyboard.
 */
export function DaylightTimeline({ className, large }: { className?: string; large?: boolean }) {
  const day = useSolarDay()
  const start = useMissionStore((s) => s.config.assumptions.startLtstHours)
  const { okAssessment, current } = useActiveResults()
  const snapshot = useSimulationSnapshot()
  const seek = useSimStore((s) => s.seek)
  const simS = useSimStore((s) => s.simS)
  const endS = useSimStore((s) => s.endS)
  const band = useRef<HTMLDivElement>(null)
  const lane = useRef<HTMLDivElement>(null)
  // Straight after Calculate the blocks fill in the order of the walk (strip-fill in index.css).
  useLayoutEffect(() => {
    const el = lane.current
    if (!el || !okAssessment || !isRevealing()) return
    delete el.dataset.fill
    void el.offsetWidth
    el.dataset.fill = ''
  }, [okAssessment])

  const sun = day ? sunAt(day, snapshot.ltstHours) : null
  // Results that no longer match the inputs stay visible but faded, as the routes on the map do.
  const planStart = okAssessment?.assumptionsUsed.startLtstHours ?? start
  const blocks = okAssessment ? stripBlocks(okAssessment, planStart) : []
  const at = (s: number) => planStart + s / MARS_HOUR_SECONDS

  const summary = day
    ? `Modelled daylight from ${formatLtst(day.sunriseLtstHours)} to ${formatLtst(day.sunsetLtstHours)} Mars time.` +
      (current && okAssessment?.totalMissionS != null
        ? ` Walk planned from ${formatLtst(planStart)} to ${formatLtst(at(okAssessment.totalMissionS))}.` +
          (blocks.some((b) => b.label) ? ` ${blocks.find((b) => b.label)!.label}.` : '')
        : ' No walk planned yet.')
    : ''

  // Where a finger landed, until it has clearly moved along the strip. It may be starting to scroll the page.
  const landed = useRef<{ x: number; y: number } | null>(null)
  const move = (e: PointerEvent) => {
    if (endS <= 0 || !band.current) return
    const rect = band.current.getBoundingClientRect()
    seek((((e.clientX - rect.left) / rect.width) * 24 - start) * MARS_HOUR_SECONDS)
  }

  return (
    <div className={cn('sky-strip min-w-0', large && 'sky-strip-large', className)}>
      {summary && <p className="sr-only">{summary}</p>}
      <div
        className={cn('sky-field', endS > 0 && 'cursor-pointer')}
        onPointerDown={(e) => {
          if (e.button !== 0 || endS <= 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          landed.current = e.pointerType === 'touch' ? { x: e.clientX, y: e.clientY } : null
          if (!landed.current) move(e)
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture?.(e.pointerId)) return
          if (landed.current) {
            const along = Math.abs(e.clientX - landed.current.x)
            if (along < 6 || along <= Math.abs(e.clientY - landed.current.y)) return
            landed.current = null
          }
          move(e)
        }}
        // A finger that lifts without moving is a tap. One that scrolled ends in a cancel instead.
        onPointerUp={(e) => e.pointerType === 'touch' && move(e)}
      >
        <input
          type="range"
          className="sr-only"
          aria-label="Mission clock"
          min={0}
          max={Math.max(1, Math.round(endS))}
          step={60}
          value={Math.round(simS)}
          disabled={endS <= 0}
          onChange={(e) => seek(Number(e.target.value))}
          aria-valuetext={`${formatLtst(snapshot.ltstHours)} Mars time, ${formatElapsed(simS)}`}
        />
        <div ref={band} className={cn('sky-band', !day && 'hatch bg-raised')} data-sky={day ? '' : undefined}>
          {day && <div className="sky-paint absolute inset-0" style={{ background: skyGradient(day) }} aria-hidden />}
          {day ? (
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute top-0 h-full overflow-visible"
              style={{ left: percent(day.sunriseLtstHours / 24), width: percent((day.sunsetLtstHours - day.sunriseLtstHours) / 24) }}
              aria-hidden
            >
              <path d="M0 100Q50 -72 100 100" fill="none" stroke="#fff" strokeOpacity="0.6" strokeWidth="1.5" strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />
            </svg>
          ) : (
            <p className="absolute inset-0 grid place-items-center text-[13px]">
              <span className="rounded-md bg-surface px-2 py-0.5">Daylight unknown</span>
            </p>
          )}
          <div ref={lane} className={cn('sky-lane', !current && 'opacity-45')} aria-hidden>
            {blocks.map((b, i) => (
              <span
                key={`${i}-${b.kind}`}
                data-block={b.kind}
                className={cn('sky-block', BLOCK_STYLE[b.kind])}
                style={{ left: percent(b.left), width: percent(b.width), '--i': i, '--end': b.left + b.width, '--start': planStart / 24 } as CSSProperties}
              >
                {b.label && <StripLabel text={b.label} />}
              </span>
            ))}
          </div>
        </div>
        <span className="sky-cursor" style={{ left: percent(Math.min(1, snapshot.ltstHours / 24)) }} aria-hidden />
        {sun && <span className="sky-sun" style={{ left: percent(sun.x), '--y': sun.y, opacity: sun.up ? 1 : 0 } as CSSProperties} aria-hidden />}
      </div>
      <div className="@container relative mt-0.5 h-4 text-xs leading-4 text-fg-2" aria-hidden>
        {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => (
          <span
            key={h}
            className={cn('absolute', h === 24 ? '-translate-x-full' : h > 0 && '-translate-x-1/2', h % 6 !== 0 && (large ? 'max-sm:hidden' : 'max-xl:hidden'), !large && h % 12 !== 0 && '@max-[240px]:hidden')}
            style={{ left: percent(h / 24) }}
          >
            {String(h).padStart(2, '0')}:00
          </span>
        ))}
      </div>
    </div>
  )
}

/** "7 h 14 min to spare": drops the last two words, then the whole label, as its block narrows (see index.css). */
function StripLabel({ text }: { text: string }) {
  const [value, rest] = text.endsWith(' to spare') ? [text.slice(0, -' to spare'.length), ' to spare'] : [text, '']
  return (
    <span className="strip-label">
      {value}
      {rest && <span className="strip-label-rest">{rest}</span>}
    </span>
  )
}

/** Key for the strip. Words beside every colour and pattern. */
export function TimelineKey() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-fg-2">
      {[
        ['bg-out', 'Walk out'],
        ['bg-science', 'Science'],
        ['bg-ret', 'Walk back'],
        ['border border-edge bg-surface', 'Time to spare'],
        ['hatch border border-edge', 'Reserve'],
      ].map(([cls, label]) => (
        <li key={label} className="flex items-center gap-1.5">
          <span className={cn('h-2.5 w-4 rounded-[3px]', cls)} aria-hidden />
          {label}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span className="sky-paint h-2.5 w-6 rounded-[3px]" style={{ background: 'linear-gradient(90deg,var(--color-night),var(--color-dawn),var(--color-day))' }} aria-hidden />
        Night to day
      </li>
      <li className="basis-full text-fg-3">The Sun’s height and the sky colours are only for looks.</li>
    </ul>
  )
}
