import { Clock, Footprints, Route, ShieldAlert, SlidersHorizontal } from 'lucide-react'
import { ElevationProfile } from '@/components/charts/Charts'
import { Details, EmptyState, PageSection, Points, Stat, StatusAlert } from '@/components/layout/primitives'
import {
  FeasibilityHeadline,
  MarginBreakdown,
  MODE_LABEL,
  ResultOrigin,
  RouteComparison,
  ServiceErrorAlert,
  ViolationList,
} from '@/components/planner/MissionBlocks'
import { SourceBadge } from '@/components/provenance/Provenance'
import { DaylightTimeline, TimelineKey } from '@/components/simulation/DaylightTimeline'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/controls'
import { useActiveResults } from '@/hooks/useActiveResults'
import { MARS_HOUR_SECONDS, services, type GridCoord, type RouteLeg } from '@/services'
import { useDataStore } from '@/stores/dataStore'
import { useMissionStore } from '@/stores/missionStore'
import { useUiStore } from '@/stores/uiStore'
import { cn } from '@/utils/cn'
import { formatElapsed } from '@/utils/plain'
import { formatDegrees, formatDistance, formatDuration, formatGeo, formatGrid, formatLtst, formatMargin } from '@/utils/format'

function LegFigures({ leg, travelS }: { leg: RouteLeg; travelS: number | null }) {
  const outbound = leg.id === 'outbound'
  return (
    <div>
      <h3 className="flex items-center gap-3 text-base font-semibold">
        <span className={cn('w-7 shrink-0', outbound ? 'border-t-4 border-out' : 'border-t-4 border-dashed border-ret')} aria-hidden />
        {outbound ? 'Walk out' : 'Walk back'}
      </h3>
      <dl className="mt-4 grid grid-cols-3 gap-x-4 gap-y-4">
        <Stat label="Distance" value={formatDistance(leg.distanceM)} />
        <Stat label="Time" value={formatDuration(travelS)} />
        <Stat label="Steepest part" value={formatDegrees(leg.maxSlopeDeg)} />
        <Stat label="Usual slope" value={formatDegrees(leg.meanSlopeDeg)} />
        <Stat label="Uphill" value={`${Math.round(leg.ascentM)} m`} />
        <Stat label="Downhill" value={`${Math.round(leg.descentM)} m`} />
      </dl>
      <p className="mt-4 text-[13px] leading-5 text-fg-2">
        {outbound
          ? leg.waypointDistancesM.map((w) => `${w.label} at ${formatDistance(w.distanceM)}`).join(', ')
          : 'Straight back to the habitat'}
      </p>
    </div>
  )
}

/** Position as verified lon/lat when the terrain is georeferenced, otherwise as demo grid metres. */
function Where({ p }: { p: GridCoord }) {
  const verified = useDataStore((s) => s.manifest?.georeference.kind === 'verified')
  const geo = verified ? services.terrain.toGeo(p) : null
  return geo ? (
    <>
      {formatGeo(geo.lonEast, 'lon')}, {formatGeo(geo.latNorth, 'lat')}
    </>
  ) : (
    <>
      x {formatGrid(p.x)}, y {formatGrid(p.y)}
    </>
  )
}

export function SummaryView() {
  const config = useMissionStore((s) => s.config)
  const solar = useMissionStore((s) => s.solar)
  const { route, okRoute, assessment, okAssessment, status, stale } = useActiveResults()
  const setView = useUiStore((s) => s.setView)
  const a = okAssessment?.assumptionsUsed ?? config.assumptions
  const day = solar?.status === 'ok' ? solar.day : null
  const scenario = services.solar.listScenarios().find((s) => s.id === a.solarScenarioId)
  const stops = [...config.stops, ...(config.destination ? [config.destination] : [])]
  const busy = status === 'calculating' || stale
  const verifiedGeo = useDataStore((s) => s.manifest?.georeference.kind === 'verified')

  // The same facts as the cards, as one paragraph for screen readers and copy-paste.
  const plain =
    okAssessment && okRoute
      ? `${config.name}: ${MODE_LABEL[config.routeMode]} route, ${formatDistance(okRoute.totalDistanceM)} round trip, ` +
        `${formatDuration(okAssessment.totalMissionS)} including ${formatDuration(okAssessment.scienceS)} of science, steepest slope ${formatDegrees(okRoute.maxSlopeDeg)} ` +
        `against a ${a.maxSlopeDeg}° limit. Time to spare ${formatMargin(okAssessment.returnMarginS)} after a ${formatDuration(okAssessment.reserveS)} reserve. ` +
        `Result: ${okAssessment.feasibility} under selected assumptions. ` +
        (okRoute.terrainAwarePathfinding
          ? 'Scientific engine result on real NASA/USGS terrain; constraints are illustrative, not for navigation.'
          : 'Demonstration result, not for navigation.')
      : null

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-[1120px] px-4 pt-6 pb-10 sm:px-6 sm:pt-10">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 basis-72">
            <h1 className="text-[28px] leading-9 font-semibold tracking-tight [overflow-wrap:anywhere]">{config.name || 'Untitled Marswalk'}</h1>
            <p className="mt-1.5 text-sm text-fg-2">
              {MODE_LABEL[config.routeMode]}, simulated
            </p>
          </div>
          <Button onClick={() => setView('control')}>Edit this walk</Button>
        </header>

        {status === 'idle' ? (
          <div className="mt-6">
            <EmptyState
              icon={Route}
              title="No mission calculated"
              action={
                <Button variant="primary" onClick={() => setView('control')}>
                  Open Setup
                </Button>
              }
            >
              Plan a walk first. Its summary shows up here.
            </EmptyState>
          </div>
        ) : (
          <>
            <section className="pt-8 pb-8 sm:pt-10" aria-labelledby="verdict-title" aria-busy={busy}>
              <h2 id="verdict-title" className="sr-only">
                Verdict
              </h2>
              {busy && !okAssessment ? (
                <>
                  <FeasibilityHeadline size="lg" />
                  <Skeleton className="mt-5 h-24 max-w-md" />
                </>
              ) : (
                <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
                  {okAssessment && (
                    <div className={cn(busy && 'opacity-45')}>
                      <p className="text-sm text-fg-2">Time to spare</p>
                      <p className="num mt-1 text-[clamp(52px,9vw,92px)] leading-none font-light tracking-[-0.045em]">{formatMargin(okAssessment.returnMarginS)}</p>
                      <p className="mt-3 text-sm text-fg-2">plus {formatDuration(okAssessment.reserveS)} in reserve</p>
                    </div>
                  )}
                  <div className="max-w-[46ch] min-w-0">
                    <FeasibilityHeadline size="lg" />
                  </div>
                </div>
              )}
              {plain && <p className="sr-only">{plain}</p>}

              {assessment?.status === 'error' && (
                <div className="mt-6">
                  <ServiceErrorAlert error={assessment} title="The plan could not be checked" />
                </div>
              )}
              {route?.status === 'error' && (
                <div className="mt-6">
                  <ServiceErrorAlert error={route} title="No route could be found" />
                </div>
              )}
              {okAssessment && okAssessment.violations.length > 0 && (
                <div className="mt-6">
                  <h3 className="mb-3 text-base font-semibold">Why</h3>
                  <ViolationList assessment={okAssessment} />
                </div>
              )}
            </section>

            {/* The day runs the full width of the page: it is the picture that explains the number above. */}
            <section className="pb-8 lg:pb-10" aria-labelledby="day-title">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 id="day-title" className="text-[19px] leading-7 font-semibold tracking-[-0.01em]">
                  Your day on Mars
                </h2>
                <SourceBadge id="mars24-solar" />
              </div>
              <DaylightTimeline large />
              <div className="mt-4">
                <TimelineKey />
              </div>
              {solar?.status === 'error' && (
                <StatusAlert tone="unknown" title="Daylight unknown" className="mt-4">
                  {solar.detail}
                </StatusAlert>
              )}
              {okAssessment && (
                <>
                  <dl className={cn('mt-7 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4', busy && 'opacity-45')}>
                    <Stat label="Total distance" value={formatDistance(okRoute?.totalDistanceM)} />
                    <Stat label="Time outside" value={formatDuration(okAssessment.totalMissionS)} />
                    <Stat
                      label="Walking"
                      value={formatDuration(okAssessment.outboundTravelS !== null ? okAssessment.outboundTravelS + okAssessment.returnTravelS! : null)}
                    />
                    <Stat label="Science stops" value={formatDuration(okAssessment.scienceS)} />
                  </dl>
                  <ol
                    className={cn('mt-6 grid border-t border-line text-sm lg:grid-flow-col lg:grid-cols-2 lg:gap-x-12', busy && 'opacity-45')}
                    style={{ gridTemplateRows: `repeat(${Math.ceil(okAssessment.events.length / 2)}, auto)` }}
                  >
                    {okAssessment.events.map((e, i) => (
                      <li key={i} className="grid grid-cols-[52px_1fr_auto] items-baseline gap-3 border-b border-line py-2.5">
                        <span className="num font-medium">{formatLtst(a.startLtstHours + e.atS / MARS_HOUR_SECONDS)}</span>
                        <span className="min-w-0 [overflow-wrap:anywhere]">{e.label}</span>
                        <span className="num text-xs text-fg-2">{formatElapsed(e.atS)}</span>
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </section>

            <PageSection id="profile" title="Ups and downs" aside={<SourceBadge id="usgs-hirise-dtm" />}>
              {okRoute ? (
                <>
                  <ElevationProfile route={okRoute} maxSlopeDeg={a.maxSlopeDeg} />
                  <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-3">
                    <dl className="flex gap-8">
                      <Stat label="Steepest part" value={formatDegrees(okRoute.maxSlopeDeg)} />
                      <Stat label="You allow" value={`${a.maxSlopeDeg}°`} />
                    </dl>
                    <div className="min-w-48 flex-1">
                      <div className="relative h-1.5 overflow-hidden rounded-full bg-raised" aria-hidden>
                        <div className="absolute inset-y-0 left-0 rounded-full bg-fg" style={{ width: `${Math.min(100, (okRoute.maxSlopeDeg / a.maxSlopeDeg) * 100)}%` }} />
                      </div>
                      <p className="mt-2 text-[13px] leading-5 text-fg-2">
                        {((okRoute.maxSlopeDeg / a.maxSlopeDeg) * 100).toFixed(0)}% of your limit. Rocks and loose ground do not show up.
                      </p>
                    </div>
                  </div>
                </>
              ) : busy ? (
                <Skeleton className="h-64" />
              ) : (
                <StatusAlert tone="unknown" title="Nothing to draw">
                  There is no route yet.
                </StatusAlert>
              )}
            </PageSection>

            {okRoute && okAssessment && (
              <PageSection id="legs" title="There and back">
                <div className="grid gap-x-12 gap-y-9 md:grid-cols-2">
                  <LegFigures leg={okRoute.outbound} travelS={okAssessment.outboundTravelS} />
                  <LegFigures leg={okRoute.inbound} travelS={okAssessment.returnTravelS} />
                </div>
              </PageSection>
            )}

            <PageSection id="stops" title="Places on the way">
              <ol className="divide-y divide-line text-sm">
                <li className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 pb-3">
                  <span>
                    <span className="font-medium">Habitat</span>
                    <span className="block text-[13px] text-fg-2">start and finish</span>
                  </span>
                  <span className="num text-[13px] text-fg-2">{config.habitat ? <Where p={config.habitat.position} /> : 'Not set'}</span>
                </li>
                {stops.map((s, i) => (
                  <li key={s.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3">
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                      <span className="font-medium">{s.label}</span>
                      <span className="block text-[13px] text-fg-2">
                        {config.destination && i === stops.length - 1 ? 'destination' : `stop ${i + 1}`}, {s.durationMin} min science
                      </span>
                    </span>
                    <span className="num text-[13px] text-fg-2">
                      <Where p={s.position} />
                    </span>
                  </li>
                ))}
                {!config.destination && <li className="py-3 text-fg-2">Destination not set</li>}
              </ol>
              <p className="border-t border-line pt-3 text-xs leading-5 text-fg-3">
                {verifiedGeo
                  ? 'Longitude and latitude on Mars'
                  : 'Metres on the example map, not real Mars positions'}
              </p>
            </PageSection>

            <PageSection id="comparison" title="Two ways to walk it">
              <RouteComparison />
            </PageSection>

            {okAssessment && okAssessment.returnMarginS !== null && (
              <PageSection id="margin" title="Where the time goes" aside={<SourceBadge id="eva-assumptions" />}>
                <MarginBreakdown assessment={okAssessment} />
              </PageSection>
            )}

            <PageSection id="assumptions" title="What this assumes" aside={<SourceBadge id="eva-assumptions" />}>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
                {(
                  [
                    ['Walking speed', `${a.walkingSpeedMps} m/s`, 'the same on all ground'],
                    ['Steepest slope', `${a.maxSlopeDeg}°`, 'steeper is off limits'],
                    ['Reserve', `${a.reserveMin} min`, 'kept in hand'],
                    ['Start time', formatLtst(a.startLtstHours), 'Mars clock'],
                    ['Longest time outside', a.maxEvaEnabled ? `${a.maxEvaHours} h` : 'No limit', a.maxEvaEnabled ? 'Earth hours' : 'sunset is the deadline'],
                    ['Daylight', day ? `${formatLtst(day.sunriseLtstHours)}–${formatLtst(day.sunsetLtstHours)}` : '—', scenario?.title.replaceAll(' · ', ', ')],
                  ] as const
                ).map(([label, value, sub]) => (
                  <Stat key={label} label={label} value={value} sub={sub} />
                ))}
              </dl>
            </PageSection>

            <PageSection id="reading" title="How to read this">
              <Points
                className="grid gap-x-12 gap-y-4 space-y-0 md:grid-cols-2"
                items={[
                  { icon: ShieldAlert, tone: 'text-warn', lead: '“Feasible” does not mean safe', text: 'It only means the plan fits the numbers above.' },
                  { icon: SlidersHorizontal, lead: 'The limits are examples', text: 'They were chosen for this app. They are not NASA rules.' },
                  { icon: Footprints, lead: 'Walking speed never changes', text: 'Hills, rocks and tired legs do not slow this walker down.' },
                  { icon: Clock, lead: 'The reserve is extra', text: 'It is taken off before the time to spare is counted.' },
                ]}
              />
              <div className="mt-6">
              <Details ruled title="Technical details">
                {assessment && <ResultOrigin source={assessment.source} />}
                <p>Mission ID {config.id}</p>
                <p>
                  Walking time is {okRoute?.outbound.surfaceDistanceM !== undefined ? '3-D surface length' : 'distance'} divided by a constant speed. The return
                  leg is routed on its own.
                </p>
                <p>Slope is per terrain cell and cannot see rocks or loose ground.</p>
                {verifiedGeo && <p>Positions are planetocentric longitude and latitude, Mars 2000, from the same transform as the scientific engine.</p>}
                {okRoute && <p>Route: {okRoute.method}</p>}
                {day?.approximations.map((x) => (
                  <p key={x}>Daylight: {x}</p>
                ))}
              </Details>
              </div>
            </PageSection>
          </>
        )}
      </div>
    </div>
  )
}
