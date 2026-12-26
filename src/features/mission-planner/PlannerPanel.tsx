import { Flag, House, Pencil } from 'lucide-react'
import { useId, useState, type ReactNode, type SelectHTMLAttributes } from 'react'
import { Details, FEASIBILITY, Points, Section, StatusAlert } from '@/components/layout/primitives'
import { KindBadge, SourceBadge } from '@/components/provenance/Provenance'
import { Button } from '@/components/ui/button'
import { Collapsible, NumberField, Segmented, Select, Switch } from '@/components/ui/controls'
import { SettlingNumber } from '@/components/ui/SettlingNumber'
import { Tooltip } from '@/components/ui/overlay'
import { ASSUMPTION_LIMITS as LIMITS, services, type GridCoord, type RouteMode } from '@/services'
import { useActiveResults } from '@/hooks/useActiveResults'
import { useDataStore } from '@/stores/dataStore'
import { useMissionStore } from '@/stores/missionStore'
import { useUiStore, type PlacementTarget } from '@/stores/uiStore'
import { formatDegrees, formatGeo, formatGrid, formatLtst, formatMargin, formatMetres } from '@/utils/format'
import { cn } from '@/utils/cn'
import { plainVerdict, slopeWord } from '@/utils/plain'
import { validityIssue } from '@/utils/validation'
import { PlacementNotice } from './PlacementNotice'

/** How steep a place is, or why that is unknown. */
function TerrainLine({ position }: { position: GridCoord }) {
  // Re-read terrain whenever it reloads.
  useDataStore((s) => s.revision)
  const sample = services.terrain.sample(position)
  const issue = validityIssue(sample.validity)
  return issue ? (
    <p className="text-[13px] text-bad">{issue}</p>
  ) : (
    <p className="text-[13px] text-fg-2">
      {formatDegrees(sample.slopeDeg)} slope, {slopeWord(sample.slopeDeg!)}
    </p>
  )
}

function Coordinates({ position }: { position: GridCoord }) {
  useDataStore((s) => s.revision)
  const { geo, elevationM } = services.terrain.sample(position)
  const nominal = useDataStore((s) => s.manifest?.georeference.kind !== 'verified')
  return (
    <div className="text-xs leading-5 text-fg-2">
      <p>
        x {formatGrid(position.x)}, y {formatGrid(position.y)}
      </p>
      {geo && (
        <p>
          {formatGeo(geo.lonEast, 'lon')}, {formatGeo(geo.latNorth, 'lat')}
        </p>
      )}
      <p>Height {formatMetres(elevationM, 1)}, from Mars zero level</p>
      {nominal && <p>Example position, not a real Mars location</p>}
    </div>
  )
}

/** One place on the walk: marker, name, terrain, its actions, and the time spent there. */
function Leg({
  marker,
  name,
  spoken,
  position,
  empty,
  target,
  actions,
  aside,
}: {
  marker: ReactNode
  name: string
  /** Short name used in the accessible names of the actions. */
  spoken: string
  position: GridCoord | null
  empty?: string
  target?: PlacementTarget
  actions?: ReactNode
  aside?: ReactNode
}) {
  const [showCoordinates, setShowCoordinates] = useState(false)
  const id = useId()
  const placing = useUiStore((s) => target !== undefined && s.placement === target)
  const start = useUiStore((s) => s.startPlacement)
  const cancel = useUiStore((s) => s.cancelPlacement)
  const entry = useUiStore((s) => s.openCoordinateEntry)
  const terrainReady = useDataStore((s) => s.manifest !== null)
  const enter = target && (
    <Button size="sm" variant="link" disabled={!terrainReady} onClick={() => entry(target)}>
      Enter coordinates
    </Button>
  )
  return (
    <li className="leg">
      {marker}
      <div className="min-w-0">
        <p className="leading-5 font-medium break-words">{name}</p>
        {position ? <TerrainLine position={position} /> : <p className="text-[13px] text-fg-2">{empty}</p>}
        <div className="flex flex-wrap gap-x-3.5">
          {target && (
            <Button size="sm" variant="link" disabled={!terrainReady} aria-pressed={placing} onClick={() => (placing ? cancel() : start(target))}>
              {placing ? 'Cancel placing' : position ? 'Move on map' : 'Place on map'}
            </Button>
          )}
          {position ? (
            <Button
              size="sm"
              variant="link"
              aria-label={`${spoken} coordinates`}
              aria-expanded={showCoordinates}
              aria-controls={id}
              onClick={() => setShowCoordinates(!showCoordinates)}
            >
              Coordinates
            </Button>
          ) : (
            enter
          )}
          {actions}
        </div>
        {position && (
          <div id={id} hidden={!showCoordinates} className="pb-1">
            {showCoordinates && (
              <>
                <Coordinates position={position} />
                {enter}
              </>
            )}
          </div>
        )}
      </div>
      {aside}
    </li>
  )
}

/** A native select behind plain link text: a full keyboard and touch picker in the space of two words. */
function LinkSelect({ text, ...props }: { text: string } & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className={cn('link-select', props.disabled && 'opacity-45')}>
      <span aria-hidden>{text}</span>
      <select {...props} />
    </span>
  )
}

function AssumptionRow({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[1fr_116px] items-start gap-3">
      <div className="pt-2">
        <p className="text-[13px]">{label}</p>
        {hint && <p className="text-xs text-fg-3">{hint}</p>}
      </div>
      {children}
    </div>
  )
}

/** The verdict on the current inputs, so an edit shows its effect without leaving Setup. */
function PlanState() {
  const { okAssessment, current, status, stale } = useActiveResults()
  if (okAssessment && current) {
    const f = FEASIBILITY[okAssessment.feasibility]
    return (
      <p className="plan-state mt-3 flex items-start gap-2 text-[13px]" role="status">
        <f.icon className={cn('size-5 shrink-0', f.color)} aria-hidden />
        <span className="min-w-0">
          <span className="plan-state-full block">
            <span className="block font-medium">{plainVerdict(okAssessment)}</span>
            <span className="block text-fg-2">{f.label}</span>
          </span>
          <span className="plan-state-brief hidden">{f.short}</span>
          {okAssessment.returnMarginS !== null && (
            <span className="block text-fg-2">
              <span className="plan-state-full">Time to spare </span>
              <SettlingNumber value={okAssessment.returnMarginS} format={formatMargin} />
            </span>
          )}
        </span>
      </p>
    )
  }
  return (
    <p className="plan-state mt-3 text-[13px] text-fg-2" role="status">
      {status === 'calculating'
        ? 'Working out both routes'
        : stale
          ? 'You changed the plan. Calculate it again'
          : status === 'idle'
            ? 'Not calculated yet'
            : 'The plan could not be checked. See Result'}
    </p>
  )
}

export function PlannerPanel() {
  const config = useMissionStore((s) => s.config)
  const isDemo = useMissionStore((s) => s.isDemo)
  const status = useMissionStore((s) => s.status)
  const issues = useMissionStore((s) => s.issues)
  const m = useMissionStore.getState()
  const waypoints = useDataStore((s) => s.waypoints)
  const waypointsError = useDataStore((s) => s.waypointsError)
  const terrainError = useDataStore((s) => s.terrainError)
  const startPlacement = useUiStore((s) => s.startPlacement)
  const deciding = useUiStore((s) => s.placementIssue !== null)
  const nameId = useId()
  const a = config.assumptions
  const scenarios = services.solar.listScenarios()
  const calculating = status === 'calculating'
  const hasResults = status !== 'idle'

  // Waypoints go through the same placement check as a click: one on terrain steeper than the
  // slope limit opens the confirm-to-snap prompt instead of being used silently.
  const pickWaypoint = (id: string, as: 'destination' | 'stop') => {
    const wp = waypoints.find((w) => w.id === id)
    if (!wp) return
    useUiStore
      .getState()
      .attemptPlace(as, wp.position, { label: wp.title, waypointId: wp.id, durationMin: wp.suggestedDurationMin })
  }

  const waypointOptions = (
    <>
      <option value="" disabled>
        {waypointsError ? 'The list did not load' : waypoints.length === 0 ? 'No places listed' : 'Places to visit'}
      </option>
      {waypoints.map((w) => (
        <option key={w.id} value={w.id}>
          {w.title} ({w.labelQuality === 'cited' ? 'real rover stop' : 'example'})
        </option>
      ))}
    </>
  )

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="px-5 pt-4 empty:hidden">
          <PlacementNotice />
        </div>
        <Section>
          <h2 className="sr-only">Setup</h2>
          <label htmlFor={nameId} className="sr-only">
            Mission name
          </label>
          <div className="mission-name">
            <textarea
              id={nameId}
              rows={1}
              value={config.name}
              maxLength={48}
              placeholder="Name this walk"
              onChange={(e) => m.setName(e.target.value.replace(/\n/g, ' '))}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), e.currentTarget.blur())}
            />
            <span aria-hidden>{config.name || 'Name this walk'} </span>
            <Pencil aria-hidden />
          </div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] text-fg-2">{isDemo ? 'Sample walk' : 'Your walk'}</p>
            <div className="-mr-2.5 flex">
              <Tooltip label="Load the sample mission">
                <Button size="sm" variant="ghost" onClick={() => useUiStore.getState().loadSample()}>
                  Sample
                </Button>
              </Tooltip>
              <Tooltip label="Clear the mission">
                <Button size="sm" variant="ghost" onClick={m.reset}>
                  Reset
                </Button>
              </Tooltip>
            </div>
          </div>
        </Section>

        {terrainError && (
          <Section>
            <StatusAlert tone="bad" title="Ground data did not load">
              You can place spots once it loads.
            </StatusAlert>
          </Section>
        )}

        <Section>
          <h3 className="sr-only">The walk, in order</h3>
          <ol className="itinerary">
            <Leg
              marker={
                <span className="pin rounded-[9px] bg-fg text-bg" aria-hidden>
                  <House />
                </span>
              }
              name={config.habitat ? 'Habitat' : 'No habitat yet'}
              spoken="Habitat"
              position={config.habitat?.position ?? null}
              empty="Where the walk starts and ends."
              target="habitat"
              aside={<KindBadge kind="simulated" className="mt-0.5" />}
            />
            {config.stops.map((s, i) => (
              <Leg
                key={s.id}
                marker={
                  <span className="pin rounded-full bg-surface text-[13px] font-semibold text-fg ring-2 ring-fg ring-inset" aria-hidden>
                    {i + 1}
                  </span>
                }
                name={s.label}
                spoken={s.label}
                position={s.position}
                actions={
                  <Button size="sm" variant="link" aria-label={`Remove ${s.label}`} onClick={() => m.removeStop(s.id)}>
                    Remove
                  </Button>
                }
                aside={
                  <NumberField
                    label={`Science time at ${s.label}`}
                    hideLabel
                    className="w-[84px]"
                    value={s.durationMin}
                    onCommit={(v) => m.setStopDuration(s.id, v)}
                    {...LIMITS.stopDurationMin}
                    unit="min"
                  />
                }
              />
            ))}
            <Leg
              marker={
                <span className="pin rounded-full bg-science text-bg" aria-hidden>
                  <Flag />
                </span>
              }
              name={config.destination?.label ?? 'No destination yet'}
              spoken="Destination"
              position={config.destination?.position ?? null}
              empty="Where you want to go."
              target="destination"
              actions={
                <LinkSelect
                  text="Choose from list"
                  aria-label="Choose the destination from the list"
                  value={config.destination?.waypointId ?? ''}
                  disabled={waypoints.length === 0}
                  onChange={(e) => pickWaypoint(e.target.value, 'destination')}
                >
                  {waypointOptions}
                </LinkSelect>
              }
              aside={
                config.destination && (
                  <NumberField
                    label="Activity duration"
                    hideLabel
                    className="w-[84px]"
                    value={config.destination.durationMin}
                    onCommit={(v) => m.setStopDuration('destination', v)}
                    {...LIMITS.stopDurationMin}
                    unit="min"
                  />
                )
              }
            />
          </ol>
          <div className="mt-1 flex flex-wrap items-center gap-x-3.5 pl-[42px]">
            <Button size="sm" variant="link" onClick={() => startPlacement('stop')} disabled={!!terrainError}>
              Add a stop on the map
            </Button>
            {waypoints.length > 0 && (
              <LinkSelect text="Add from list" aria-label="Add a stop from the list" value="" onChange={(e) => pickWaypoint(e.target.value, 'stop')}>
                {waypointOptions}
              </LinkSelect>
            )}
          </div>
        </Section>

        <Section title="Which way?">
          <Segmented<RouteMode>
            label="Route preference"
            value={config.routeMode}
            onChange={m.setRouteMode}
            options={[
              { value: 'shortest', label: 'Shortest walk' },
              { value: 'lower-slope', label: 'Gentler slopes' },
            ]}
          />
          <Details title="How routes are chosen">
            <Points
              items={[
                { lead: 'Shortest walk', text: 'The fewest metres on ground you allow.' },
                { lead: 'Gentler slopes', text: 'A longer way round to stay on easier ground. It may still climb.' },
                { lead: 'Never crossed', text: 'Ground that is too steep, or that has no data.' },
              ]}
            />
            <SourceBadge id="route-geometry" />
          </Details>
        </Section>

        <Section className="pt-0">
          <div className="border-t border-line pt-2">
          <Collapsible title="Speed, limits and start time" hint="Example values you can change, not NASA limits">
            <div className="space-y-3">
              <AssumptionRow label="Walking speed" hint="The same on all ground">
                <NumberField
                  label="Walking speed"
                  hideLabel
                  value={a.walkingSpeedMps}
                  onCommit={(v) => m.setAssumption('walkingSpeedMps', v)}
                  {...LIMITS.walkingSpeedMps}
                  unit="m/s"
                />
              </AssumptionRow>
              <AssumptionRow label="Steepest slope allowed" hint="Steeper ground is off limits">
                <NumberField
                  label="Steepest slope allowed"
                  hideLabel
                  value={a.maxSlopeDeg}
                  onCommit={(v) => m.setAssumption('maxSlopeDeg', v)}
                  {...LIMITS.maxSlopeDeg}
                  unit="°"
                />
              </AssumptionRow>
              <AssumptionRow label="Reserve" hint="Time you keep in hand">
                <NumberField
                  label="Reserve"
                  hideLabel
                  value={a.reserveMin}
                  onCommit={(v) => m.setAssumption('reserveMin', v)}
                  {...LIMITS.reserveMin}
                  unit="min"
                />
              </AssumptionRow>
              <AssumptionRow label="Start time" hint={`${formatLtst(a.startLtstHours)} on the Mars clock`}>
                <NumberField
                  label="Start time, Mars clock hours"
                  hideLabel
                  value={a.startLtstHours}
                  onCommit={(v) => m.setAssumption('startLtstHours', v)}
                  {...LIMITS.startLtstHours}
                  unit="h"
                />
              </AssumptionRow>
              <AssumptionRow label="Warning level" hint="Warn me below this much to spare">
                <NumberField
                  label="Warning level"
                  hideLabel
                  value={a.warningMarginMin}
                  onCommit={(v) => m.setAssumption('warningMarginMin', v)}
                  {...LIMITS.warningMarginMin}
                  unit="min"
                />
              </AssumptionRow>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label htmlFor={`${nameId}-solar`} className="text-[13px]">
                    Which Mars day
                  </label>
                  <SourceBadge id="mars24-solar" />
                </div>
                <Select
                  id={`${nameId}-solar`}
                  value={a.solarScenarioId}
                  disabled={scenarios.length === 0}
                  onChange={(e) => m.setAssumption('solarScenarioId', e.target.value)}
                >
                  {scenarios.length === 0 && <option value="">No daylight times available</option>}
                  {scenarios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="flex items-center justify-between gap-3">
                <label htmlFor={`${nameId}-eva`} className="text-[13px]">
                  Limit time outside
                  <span className="block text-xs text-fg-3">Off means sunset is the deadline</span>
                </label>
                <Switch
                  id={`${nameId}-eva`}
                  label="Limit time outside"
                  checked={a.maxEvaEnabled}
                  onChange={(on) => m.setAssumption('maxEvaEnabled', on)}
                />
              </div>
              {a.maxEvaEnabled && (
                <AssumptionRow label="Longest time outside">
                  <NumberField
                    label="Longest time outside"
                    hideLabel
                    value={a.maxEvaHours}
                    onCommit={(v) => m.setAssumption('maxEvaHours', v)}
                    {...LIMITS.maxEvaHours}
                    unit="h"
                  />
                </AssumptionRow>
              )}
              <Button size="sm" variant="ghost" className="-ml-2.5" onClick={m.restoreDefaultAssumptions}>
                Restore the starting values
              </Button>
            </div>
          </Collapsible>
          </div>
        </Section>
      </div>

      <footer className="planner-footer px-5 pt-3 pb-3.5">
        {issues.length > 0 && (
          <StatusAlert live tone="bad" title="Before you can calculate" className="mb-3">
            <ul className="space-y-1">
              {issues.map((i) => (
                <li key={i.message}>{i.message}</li>
              ))}
            </ul>
          </StatusAlert>
        )}
        <Button variant={deciding ? 'secondary' : 'primary'} size="lg" className="planner-go w-full" loading={calculating} onClick={() => useUiStore.getState().calculateMission()}>
          {calculating ? 'Calculating' : hasResults ? 'Recalculate mission' : 'Calculate mission'}
        </Button>
        <PlanState />
      </footer>
    </>
  )
}
