import { Timer } from 'lucide-react'
import { EmptyState, FEASIBILITY, Section, Stat, StatusAlert } from '@/components/layout/primitives'
import { SourceBadge } from '@/components/provenance/Provenance'
import { TimelineKey } from '@/components/simulation/DaylightTimeline'
import { SimulatedTag, SpeedControl, TransportControls } from '@/components/simulation/SimControls'
import { Button } from '@/components/ui/button'
import { useActiveResults } from '@/hooks/useActiveResults'
import { useSimulationSnapshot } from '@/hooks/useSimulation'
import { MARS_HOUR_SECONDS } from '@/services'
import { useMissionStore } from '@/stores/missionStore'
import { useSimStore } from '@/stores/simStore'
import { useUiStore } from '@/stores/uiStore'
import { cn } from '@/utils/cn'
import { formatDuration, formatLtst, formatMargin } from '@/utils/format'

function NoPlan() {
  const setView = useUiStore((s) => s.setView)
  const setDockTab = useUiStore((s) => s.setDockTab)
  const { status, stale } = useActiveResults()
  return (
    <EmptyState
      icon={Timer}
      title={status === 'calculating' || stale ? 'Mission is being recalculated' : 'Nothing to simulate yet'}
      action={
        <Button
          size="sm"
          onClick={() => {
            setView('control')
            setDockTab('control', 'first')
          }}
        >
          Open mission planner
        </Button>
      }
    >
      {status === 'calculating' || stale
        ? 'The clock is paused and rewound because inputs changed. It becomes available again when the new result is ready'
        : 'The clock runs along a calculated round trip. Set a habitat and destination, then calculate the mission'}
    </EmptyState>
  )
}

/** Playback tab in Simulate: clock, transport, live figures. */
export function SimulationControlPanel() {
  const snapshot = useSimulationSnapshot()
  const { okAssessment, current } = useActiveResults()
  const solar = useMissionStore((s) => s.solar)
  const simS = useSimStore((s) => s.simS)
  const endS = useSimStore((s) => s.endS)
  const seek = useSimStore((s) => s.seek)
  const day = solar?.status === 'ok' ? solar.day : null
  const ready = current && okAssessment && endS > 0
  const margin = snapshot.returnMarginS
  const warnAt = (okAssessment?.assumptionsUsed.warningMarginMin ?? 0) * 60

  const phaseLabel =
    snapshot.status === 'complete' ? 'Back at habitat' : snapshot.status === 'not-started' ? 'Ready at habitat' : (snapshot.phase?.label ?? '—')

  return (
    <>
      <h2 className="sr-only">Mission simulation</h2>
      <div className="min-h-0 flex-1 overflow-y-auto pt-3">
        <Section>
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] text-fg-2">Simulated local true solar time</p>
            <SimulatedTag />
          </div>
          <p className="num mt-0.5 text-[46px] leading-[52px] font-light tracking-[-0.035em]" aria-live="off">
            {formatLtst(snapshot.ltstHours, true)}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-fg-2">
            {day ? `${day.solLabel.replaceAll(' · ', ', ')}, sunrise ${formatLtst(day.sunriseLtstHours)}, sunset ${formatLtst(day.sunsetLtstHours)}` : 'Daylight window unknown'}
            <SourceBadge id="mars24-solar" />
          </p>
          <p className="mt-1 text-[13px] text-fg-2">Deterministic playback of the planned walk</p>
        </Section>

        {!ready ? (
          <Section>
            <NoPlan />
          </Section>
        ) : (
          <>
            <Section>
              <TransportControls />
              <label className="mt-4 block text-[13px] text-fg-2">
                Scrub mission time
                <input
                  type="range"
                  min={0}
                  max={Math.round(endS)}
                  step={60}
                  value={Math.round(simS)}
                  onChange={(e) => seek(Number(e.target.value))}
                  aria-valuetext={`T plus ${formatDuration(simS)}, ${formatLtst(snapshot.ltstHours)} local solar time`}
                  className="tap mt-1 block w-full accent-(--color-accent)"
                />
              </label>
              <p className="mt-3 mb-1.5 text-[13px] text-fg-2">Playback speed</p>
              <SpeedControl />
            </Section>

            <Section title="Now">
              <p className="text-[19px] leading-[26px] font-medium" role="status">
                {phaseLabel}
              </p>
              {snapshot.phase && (
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-raised" aria-hidden>
                  <div className="h-full w-full origin-left bg-accent" style={{ transform: `scaleX(${snapshot.phaseProgress})` }} />
                </div>
              )}
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4">
                <Stat label="Mission elapsed" value={formatDuration(snapshot.simS)} />
                <Stat label="Mission time remaining" value={formatDuration(snapshot.remainingWorkS)} />
                <Stat
                  label={okAssessment.windowLimitedBy === 'max-eva' ? 'Until EVA limit' : 'Until sunset'}
                  value={snapshot.daylightRemainingS! >= 0 ? formatDuration(snapshot.daylightRemainingS) : 'Passed'}
                />
                <Stat label="Return margin now" value={formatMargin(margin)} sub={`after ${formatDuration(okAssessment.reserveS)} reserve`} />
              </dl>
            </Section>

            <Section>
              {margin !== null && margin < 0 ? (
                <StatusAlert live tone="bad" title="Turnaround warning: return margin is gone">
                  At this point the remaining walk and the reserve no longer fit before{' '}
                  {okAssessment.windowLimitedBy === 'max-eva' ? 'the EVA limit' : 'sunset'}. This is a simulated threshold, not a suit alarm
                </StatusAlert>
              ) : margin !== null && margin < warnAt ? (
                <StatusAlert live tone="warn" title="Turnaround warning: return margin is thin">
                  {formatDuration(margin)} spare, below the {okAssessment.assumptionsUsed.warningMarginMin} min warning threshold. This is a
                  simulated threshold, not a suit alarm
                </StatusAlert>
              ) : (
                <StatusAlert tone="ok" title="Return margin holds on this plan">
                  The walk is assumed to run exactly on plan, so the margin stays constant until the mission ends
                </StatusAlert>
              )}
            </Section>
          </>
        )}
      </div>
    </>
  )
}

/** Timeline tab in Simulate: the plan as a list of timed events. */
export function SimulationEventsPanel() {
  const { okAssessment, current } = useActiveResults()
  const start = useMissionStore((s) => s.config.assumptions.startLtstHours)
  const simS = useSimStore((s) => s.simS)
  const seek = useSimStore((s) => s.seek)
  const endS = useSimStore((s) => s.endS)
  const ready = current && okAssessment && endS > 0
  const f = okAssessment ? FEASIBILITY[okAssessment.feasibility] : null
  // The last event the clock has reached: where the walk is now.
  const nowIndex = okAssessment ? okAssessment.events.filter((e) => e.atS <= simS).length - 1 : -1

  return (
    <>
      <h2 className="sr-only">Mission timeline</h2>
      <div className="min-h-0 flex-1 overflow-y-auto pt-3">
        {!ready ? (
          <Section>
            <NoPlan />
          </Section>
        ) : (
          <>
            {f && (
              <Section>
                <p className="flex items-center gap-2 text-[13px]">
                  <f.icon className={cn('size-4', f.color)} aria-hidden />
                  {f.label}
                </p>
                <div className="mt-3">
                  <TimelineKey />
                </div>
              </Section>
            )}
            <Section>
              <p className="mb-2 text-[13px] text-fg-2">Select an event to jump the clock to it</p>
              <ol>
                {okAssessment.events.map((e, i) => {
                  const passed = simS >= e.atS
                  const now = i === nowIndex
                  return (
                    <li key={`${e.kind}-${i}`} className="event" data-passed={passed || undefined}>
                      <button type="button" disabled={e.atS > endS} aria-current={now ? 'step' : undefined} onClick={() => seek(e.atS)} className="tap event-button">
                        <span className="event-dot" aria-hidden />
                        <span className={cn('min-w-0 flex-1', now && 'font-medium')}>
                          {e.label}
                          <span className="sr-only">{passed ? ', passed' : ', upcoming'}</span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className="num block">{formatLtst(start + e.atS / MARS_HOUR_SECONDS)}</span>
                          <span className="num block text-xs whitespace-nowrap text-fg-2">T+{formatDuration(e.atS)}</span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ol>
            </Section>
            {okAssessment.violations.length > 0 && (
              <Section title="Constraints">
                <div className="space-y-2">
                  {okAssessment.violations.map((v) => (
                    <StatusAlert key={v.code} tone={v.severity === 'violation' ? 'bad' : v.severity === 'warning' ? 'warn' : 'unknown'} title={v.title}>
                      {v.detail}
                    </StatusAlert>
                  ))}
                </div>
              </Section>
            )}
          </>
        )}
        <Section>
          <p className="text-xs text-fg-3">
            Simulated time only. The clock never reads a real Mars or Earth clock, and no telemetry is involved. One Mars clock
            hour lasts {(MARS_HOUR_SECONDS / 60).toFixed(2)} Earth minutes
          </p>
        </Section>
      </div>
    </>
  )
}
