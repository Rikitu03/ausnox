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
import { plainVerdict } from '@/utils/plain'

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
              Pick a start and a destination in Setup. Your result shows up here.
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
                  <h3 className="text-[13px] text-fg-2">Time to spare</h3>
                  <SourceBadge id="eva-assumptions" />
                </div>
                <p className="mt-0.5 mb-1 text-[46px] leading-[52px] font-light tracking-[-0.035em]">
                  <SettlingNumber value={okAssessment.returnMarginS} format={formatMargin} />
                </p>
                {verdict && (
                  <div role={settled ? 'status' : undefined} aria-label={settled ? 'Mission verdict' : undefined}>
                    <p className="flex items-start gap-2 text-base leading-6 font-medium">
                      <verdict.icon className={cn('mt-0.5 size-5 shrink-0', verdict.color)} aria-hidden />
                      {plainVerdict(okAssessment)}
                    </p>
                    <p className={cn('mt-0.5 pl-7 text-[13px]', verdict.color)}>{verdict.label}</p>
                    <p className="mt-1 pl-7 text-[13px] text-fg-2">
                      {okAssessment.returnMarginS !== null
                        ? `Counted to ${okAssessment.windowLimitedBy === 'max-eva' ? 'your time limit' : 'sunset'}, with ${formatDuration(okAssessment.reserveS)} in reserve.`
                        : okAssessment.feasibility === 'infeasible'
                          ? 'One of your limits is broken, so there is no time to show.'
                          : 'Something is missing, so the time to spare is unknown.'}
                    </p>
                  </div>
                )}
                {assessment?.source.kind === 'mock' && <p className="mt-2 text-xs text-warn">Demonstration result from example data</p>}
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
                  <Stat label="There and back" value={formatDistance(okRoute?.totalDistanceM)} />
                  <Stat label="Walking" value={formatDuration(travelS)} />
                  <Stat label="Science stops" value={formatDuration(okAssessment.scienceS)} />
                  <Stat
                    label="Steepest slope"
                    value={
                      <>
                        {formatDegrees(okRoute?.maxSlopeDeg)} <span className="text-[13px] font-normal tracking-normal text-fg-2">of {maxSlope}° allowed</span>
                      </>
                    }
                  />
                </dl>
              </Section>
            )}

            {assessment?.status === 'error' && (
              <Section>
                <ServiceErrorAlert error={assessment} title="The plan could not be checked" />
              </Section>
            )}
            {route?.status === 'error' && !okAssessment && (
              <Section>
                <ServiceErrorAlert error={route} title="No route could be found" />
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
                          {leg.id === 'outbound' ? 'Walk out' : 'Walk back'}
                          <span className="block text-[13px] text-fg-2">
                            {Math.round(leg.ascentM)} m up, {Math.round(leg.descentM)} m down
                          </span>
                        </span>
                        <span className="font-medium">{formatDistance(leg.distanceM)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <Details ruled title="Compare both routes">
                <RouteComparison />
              </Details>
              <Details ruled title="The science behind this">
                {assessment && <ResultOrigin source={assessment.source} />}
                {okAssessment && (
                  <>
                    <p>
                      Walking speed: {okAssessment.assumptionsUsed.walkingSpeedMps} m/s, constant over all terrain.
                      Slope limit: {maxSlope}°. Mission constraints are illustrative.
                    </p>
                    <p>Daylight uses geometric sunset, without terrain shadows, dust or refraction.</p>
                    {okRoute && (
                      <p>
                        {okRoute.identicalLegs
                          ? 'The return follows the outbound line.'
                          : 'The return is calculated on its own and follows a different line.'}
                      </p>
                    )}
                    {okAssessment.returnMarginS !== null && (
                      <div><h4 className="mb-3 font-medium text-fg">How the return margin is calculated</h4>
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
