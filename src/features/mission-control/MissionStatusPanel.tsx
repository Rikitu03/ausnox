import { Route } from 'lucide-react'
import { Details, EmptyState, FEASIBILITY, Section, Stat } from '@/components/layout/primitives'
import {
  FeasibilityHeadline,
  MarginBreakdown,
  ResultOrigin,
  RouteComparison,
  ServiceErrorAlert,
  ViolationList,
} from '@/components/planner/MissionBlocks'
import { SourceBadge } from '@/components/provenance/Provenance'
import { Button } from '@/components/ui/button'
import { SettlingNumber } from '@/components/ui/SettlingNumber'
import { Skeleton } from '@/components/ui/controls'
import { useActiveResults } from '@/hooks/useActiveResults'
import { useMissionStore } from '@/stores/missionStore'
import { useUiStore } from '@/stores/uiStore'
import { cn } from '@/utils/cn'
import { formatDegrees, formatDistance, formatDuration, formatMargin } from '@/utils/format'

/** Result tab on Plan: the margin and verdict first, then what they rest on. */
export function MissionStatusPanel() {
  const { route, okRoute, assessment, okAssessment, status, stale } = useActiveResults()
  const name = useMissionStore((s) => s.config.name)
  const maxSlope = useMissionStore((s) => s.config.assumptions.maxSlopeDeg)
  const setView = useUiStore((s) => s.setView)
  const setDockTab = useUiStore((s) => s.setDockTab)
  const firstRun = status === 'calculating' && !assessment
  const travelS =
    okAssessment?.outboundTravelS != null ? okAssessment.outboundTravelS + okAssessment.returnTravelS! : null

  const verdict = okAssessment ? FEASIBILITY[okAssessment.feasibility] : null
  const settled = verdict && !stale && status !== 'calculating'
  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto pt-2" aria-busy={status === 'calculating'}>
        <h2 className="sr-only">Result for {name || 'untitled Marswalk'}</h2>
        {!settled && (
          <Section>
            <FeasibilityHeadline />
          </Section>
        )}

        {status === 'idle' ? (
          <Section>
            <EmptyState
              icon={Route}
              title="No mission calculated"
              action={
                <Button size="sm" onClick={() => setDockTab('control', 'first')}>
                  Open Setup
                </Button>
              }
            >
              Set a habitat and a science destination in Setup, then calculate. Route, timing and return margin appear here.
            </EmptyState>
          </Section>
        ) : firstRun ? (
          <Section>
            <div className="space-y-3" role="status" aria-label="Calculating mission">
              <Skeleton className="h-12 w-52" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          </Section>
        ) : (
          <div
            className={cn('transition-opacity duration-150', (stale || status === 'calculating') && 'opacity-45')}
            aria-hidden={stale || undefined}
          >
            {okAssessment && (
              <Section>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-[13px] text-fg-2">Return margin</h3>
                  <SourceBadge id="eva-assumptions" />
                </div>
                <p className="mt-0.5 mb-1 text-[46px] leading-[52px] font-light tracking-[-0.035em]">
                  <SettlingNumber value={okAssessment.returnMarginS} format={formatMargin} />
                </p>
                {verdict && (
                  <div role={settled ? 'status' : undefined} aria-label={settled ? 'Mission verdict' : undefined}>
                    <p className={cn('flex items-start gap-2 font-medium', verdict.color)}>
                      <verdict.icon className="size-5 shrink-0" aria-hidden />
                      {verdict.label}
                    </p>
                    <p className="mt-1 text-[13px] text-fg-2">
                      {okAssessment.returnMarginS === null
                        ? okAssessment.feasibility === 'infeasible'
                          ? 'There is no return margin to show.'
                          : 'Required data is missing, so the margin is unknown and feasibility cannot be confirmed.'
                        : okAssessment.returnMarginS < 0
                          ? `The walk ends this long after the deadline: ${okAssessment.windowLimitedBy === 'max-eva' ? 'the EVA limit' : 'sunset'}, less a ${formatDuration(okAssessment.reserveS)} reserve.`
                          : `Time left before ${okAssessment.windowLimitedBy === 'max-eva' ? 'the EVA limit' : 'sunset'}, after a ${formatDuration(okAssessment.reserveS)} reserve.`}
                      {okAssessment.feasibility === 'infeasible' && ' A mission constraint is exceeded; see below.'}
                    </p>
                  </div>
                )}
                {assessment?.source.kind === 'mock' && <p className="mt-2 text-xs text-warn">Demonstration result from illustrative inputs</p>}
              </Section>
            )}
            {okAssessment && okAssessment.violations.length > 0 && (
              <Section title="Why">
                <ViolationList assessment={okAssessment} />
              </Section>
            )}
            {okAssessment && (
              <Section>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-[18px]">
                  <Stat label="Round trip" value={formatDistance(okRoute?.totalDistanceM)} />
                  <Stat label="Walking time" value={formatDuration(travelS)} />
                  <Stat label="Science time" value={formatDuration(okAssessment.scienceS)} />
                  <Stat
                    label="Steepest slope"
                    value={
                      <>
                        {formatDegrees(okRoute?.maxSlopeDeg)} <span className="text-[13px] font-normal tracking-normal text-fg-2">of {maxSlope}°</span>
                      </>
                    }
                  />
                </dl>
              </Section>
            )}

            {assessment?.status === 'error' && (
              <Section>
                <ServiceErrorAlert error={assessment} title="Feasibility could not be assessed" />
              </Section>
            )}
            {route?.status === 'error' && !okAssessment && (
              <Section>
                <ServiceErrorAlert error={route} title="Route could not be calculated" />
              </Section>
            )}
            <Section>
              {okRoute && (
                <>
                  <h3 className="sr-only">Route legs</h3>
                  <ul>
                    {[okRoute.outbound, okRoute.inbound].map((leg) => (
                      <li key={leg.id} className="grid grid-cols-[26px_1fr_auto] items-center gap-2.5 border-t border-line py-2.5">
                        <span className={cn('border-t-4', leg.id === 'outbound' ? 'border-out' : 'border-dashed border-ret')} aria-hidden />
                        <span>
                          {leg.id === 'outbound' ? 'Outbound' : 'Return'}
                          <span className="block text-[13px] text-fg-2">
                            {Math.round(leg.ascentM)} m climb, {Math.round(leg.descentM)} m descent
                          </span>
                        </span>
                        <span className="font-medium">{formatDistance(leg.distanceM)}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="pb-3 text-[13px] text-fg-2">
                    {okRoute.identicalLegs
                      ? 'The return follows the outbound line.'
                      : 'The return is calculated on its own and follows a different line.'}
                  </p>
                </>
              )}
              <Details ruled title="Compare route options">
                <RouteComparison />
              </Details>
              <Details ruled title="Scientific explanation">
                {assessment && <ResultOrigin source={assessment.source} />}
                {okAssessment && (
                  <>
                    <p>
                      Walking speed: {okAssessment.assumptionsUsed.walkingSpeedMps} m/s, constant over all terrain.
                      Slope limit: {maxSlope}°. Mission constraints are illustrative.
                    </p>
                    <p>Daylight uses geometric sunset, without terrain shadows, dust or refraction.</p>
                    {okAssessment.returnMarginS !== null && (
                      <div><h4 className="mb-3 font-medium text-fg">How the margin is calculated</h4>
                        <MarginBreakdown assessment={okAssessment} />
                      </div>
                    )}
                  </>
                )}
                <SourceBadge id="route-geometry" />
                <SourceBadge id="mars24-solar" />
              </Details>
            </Section>
          </div>
        )}
      </div>
      <footer hidden={status === 'idle'} className="result-footer flex gap-2 px-5 [&[hidden]]:hidden pt-3 pb-3.5">
        <Button variant={okAssessment?.feasibility === 'infeasible' ? 'primary' : 'ghost'} className="flex-1" onClick={() => setView('summary')}>
          Full summary
        </Button>
        <Button variant={okAssessment?.feasibility === 'infeasible' ? 'secondary' : 'primary'} className="flex-1" onClick={() => setView('simulation')}>
          Simulate
        </Button>
      </footer>
    </>
  )
}
