import { useEffect, useRef, useState } from 'react'
import { Crosshair, ExternalLink, LocateFixed, MapPinOff } from 'lucide-react'
import { TerrainHistogram } from '@/components/charts/Charts'
import { Details, EmptyState, Section, Stat, StatusAlert } from '@/components/layout/primitives'
import { LayerControls } from '@/components/map/LayerControls'
import { KindBadge, SourceBadge } from '@/components/provenance/Provenance'
import { Button } from '@/components/ui/button'
import type { ScienceWaypoint } from '@/services'
import { useDataStore } from '@/stores/dataStore'
import { useMissionStore } from '@/stores/missionStore'
import { useUiStore } from '@/stores/uiStore'
import { formatDegrees, formatGeo, formatGrid, formatMetres } from '@/utils/format'
import { slopeWord } from '@/utils/plain'
import { validityIssue } from '@/utils/validation'

function targetPurpose(title: string, description: string) {
  if (title.includes('Three Forks')) return 'Where the Perseverance rover left its rock samples.'
  if (title.includes('Skinner Ridge')) return 'Where the rover drilled into an ancient river delta.'
  return description.split(/(?<=[.!?])\s/)[0]
}

/** What can be done with a target, and where it comes from. Opens under the target it belongs to. */
function TargetDetails({ target }: { target: ScienceWaypoint }) {
  const focusMap = useUiStore((s) => s.focusMap)
  const inspect = useUiStore((s) => s.inspect)
  const attemptPlace = useUiStore((s) => s.attemptPlace)
  const ref = useRef<HTMLDivElement>(null)
  // Braces matter: newer browsers return a promise here, and React would call it as the clean-up.
  useEffect(() => {
    void ref.current?.scrollIntoView?.({ block: 'nearest' })
  }, [])
  return (
    <div ref={ref} role="group" aria-label="Selected target details" className="anim-rise pb-3 pl-[30px]">
      <KindBadge kind={target.labelQuality === 'illustrative' ? 'illustrative' : 'observed'} className="mb-2.5" />
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          onClick={() => {
            focusMap(target.position)
            // The person is reading this target, so the panel stays here and the map shows the cell.
            inspect(target.position, true)
          }}
        >
          <LocateFixed />
          Show on map
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() =>
            attemptPlace('destination', target.position, {
              label: target.title,
              waypointId: target.id,
              durationMin: target.suggestedDurationMin,
            })
          }
        >
          Set destination
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() =>
            attemptPlace('stop', target.position, {
              label: target.title,
              waypointId: target.id,
              durationMin: target.suggestedDurationMin,
            })
          }
        >
          Add stop
        </Button>
      </div>
      <Details title="More about this place">
        <p className="mt-1 text-[13px] text-fg-2">{target.description}</p>
        <p className="num mt-1 text-xs text-fg-3">
          {target.geo
            ? `${formatGeo(target.geo.lonEast, 'lon')}, ${formatGeo(target.geo.latNorth, 'lat')}`
            : `x ${formatGrid(target.position.x)}, y ${formatGrid(target.position.y)}`}
          {', '}suggested {target.suggestedDurationMin} min (simulated)
        </p>
        {target.observation && (target.observation.sol !== null || target.observation.utcDate) && (
          <p className="mt-0.5 text-xs text-fg-3">
            Perseverance{target.observation.sol !== null ? ` sol ${target.observation.sol}` : ''}
            {target.observation.utcDate ? `, ${target.observation.utcDate}` : ''}
          </p>
        )}
        {target.caveats && target.caveats.length > 0 && (
          <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs text-fg-3">
            {target.caveats.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        )}
        {target.sources && target.sources.length > 0 && (
          <ul className="mt-1.5 space-y-0.5 text-xs">
            {target.sources.map((s) => (
              <li key={s.url + s.label}>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-fg-2 underline-offset-2 hover:underline"
                >
                  {s.label}
                  <ExternalLink className="size-3" aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        )}
        <SourceBadge id="science-waypoints" />
      </Details>
    </div>
  )
}

/** Layers tab in Terrain: map layers, then the science targets. */
export function LayersPanel() {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const waypoints = useDataStore((s) => s.waypoints)
  const waypointsError = useDataStore((s) => s.waypointsError)
  return (
    <>
      <h2 className="sr-only">Layers and science</h2>
      <div className="min-h-0 flex-1 overflow-y-auto pt-3">
        <Section>
          <h3 className="sr-only">Map layers</h3>
          <LayerControls />
        </Section>
        <Section title="Places to visit" aside={<SourceBadge id="science-waypoints" />}>
          {waypointsError ? (
            <StatusAlert tone="bad" title="The list did not load">
              {waypointsError.detail}
            </StatusAlert>
          ) : waypoints.length === 0 ? (
            <EmptyState icon={MapPinOff} title="No places listed">
              You can still place a destination on the map.
            </EmptyState>
          ) : (
            <ul className="border-b border-line">
              {waypoints.map((w) => {
                const open = w.id === selectedId
                return (
                  <li key={w.id} className="border-t border-line">
                    <button type="button" aria-pressed={open} onClick={() => setSelectedId(open ? null : w.id)} className="target-choice">
                      <span className="target-mark" aria-hidden />
                      <span className="min-w-0">
                        <span className="block leading-5 font-medium">{w.title}</span>
                        <span className="mt-0.5 block text-[13px] text-fg-2">
                          {w.labelQuality === 'illustrative' ? 'Example place' : 'Real rover stop'}, {w.suggestedDurationMin} min visit
                        </span>
                        <span className="mt-0.5 block text-[13px] leading-5 text-fg-2">{targetPurpose(w.title, w.description)}</span>
                        <span className="mt-1 block text-[13px] text-accent">{open ? 'Selected' : 'View place'}</span>
                      </span>
                    </button>
                    {open && <TargetDetails target={w} />}
                  </li>
                )
              })}
            </ul>
          )}
        </Section>
      </div>
    </>
  )
}

/** Surface tab in Terrain: the selected cell, then the dataset as a whole. */
export function TerrainInspectorPanel() {
  const manifest = useDataStore((s) => s.manifest)
  const raster = useDataStore((s) => s.raster)
  const terrainError = useDataStore((s) => s.terrainError)
  const terrainSource = useDataStore((s) => s.terrainSource)
  const inspected = useUiStore((s) => s.inspected)
  const inspect = useUiStore((s) => s.inspect)
  const maxSlope = useMissionStore((s) => s.config.assumptions.maxSlopeDeg)
  const issue = inspected ? validityIssue(inspected.validity) : null
  const real = manifest !== null && manifest.status !== 'illustrative-demo'
  const v = manifest?.verification

  return (
    <>
      <h2 className="sr-only">{manifest ? 'The ground at Jezero Crater' : 'No ground data loaded'}</h2>
      <div className="min-h-0 flex-1 overflow-y-auto pt-3">
        <Section
          title="Selected spot"
          aside={
            inspected && (
              <Button size="sm" variant="ghost" className="-my-1.5" onClick={() => inspect(null)}>
                Clear
              </Button>
            )
          }
        >
          {!inspected ? (
            <EmptyState icon={Crosshair} title="No spot selected">
              Tap the map to see how steep a spot is.
            </EmptyState>
          ) : (
            <div aria-live="polite">
              {issue ? (
                <div className="mt-3 space-y-2 rounded-card bg-notice p-3.5">
                  <div className="flex items-start gap-2">
                    <KindBadge kind="unknown" />
                    <p className="text-[13px]">{issue}</p>
                  </div>
                  {inspected.validity === 'slope-unknown' && (
                    <p className="text-xs text-fg-2">
                      Height {formatMetres(inspected.elevationM, 1)}. The edge of the map has no slope data.
                    </p>
                  )}
                </div>
              ) : (
                <dl className="mt-4 grid grid-cols-2 gap-4">
                  <div>
                    <Stat
                      label="Height"
                      value={formatMetres(inspected.elevationM, 1)}
                      sub={real ? 'from Mars zero level' : 'from an example zero'}
                    />
                    <SourceBadge id={manifest?.elevationProvenanceId ?? 'usgs-hirise-dtm'} className="mt-2" />
                  </div>
                  <div>
                    <Stat
                      label="Slope"
                      value={formatDegrees(inspected.slopeDeg)}
                      sub={
                        inspected.slopeDeg! > maxSlope
                          ? `${slopeWord(inspected.slopeDeg!)}, over your ${maxSlope}° limit`
                          : `${slopeWord(inspected.slopeDeg!)}, within your ${maxSlope}° limit`
                      }
                    />
                    <SourceBadge id={manifest?.slopeProvenanceId ?? 'dem-slope'} className="mt-2" />
                  </div>
                </dl>
              )}
              <Details title="Exact position">
                                <p className="num text-xs text-fg-2">
                  x {formatGrid(inspected.grid.x)}, y {formatGrid(inspected.grid.y)}
                  {inspected.cell && `, cell ${inspected.cell.col}, ${inspected.cell.row}`}
                </p>
                {inspected.geo && (
                  <p className="num mt-0.5 text-xs text-fg-3">
                    {formatGeo(inspected.geo.lonEast, 'lon')}, {formatGeo(inspected.geo.latNorth, 'lat')}{' '}
                    <span>
                      {manifest?.georeference.kind === 'verified'
                        ? 'planetocentric, Mars 2000'
                        : 'nominal, not a verified transform'}
                    </span>
                  </p>
                )}
              </Details>
            </div>
          )}
        </Section>

        {terrainError ? (
          <Section>
            <StatusAlert tone="bad" title="Ground data did not load">
              {terrainError.detail}
            </StatusAlert>
          </Section>
        ) : manifest && raster ? (
          <>
            <Section
              title="The mapped area"
              aside={
                manifest.status === 'illustrative-demo' ? (
                  <KindBadge kind="illustrative" />
                ) : (
                  <KindBadge kind="observed" />
                )
              }
            >
              <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
                <Stat
                  label="Size"
                  value={
                    manifest.grid.groundExtentM
                      ? `${(manifest.grid.groundExtentM.eastWest / 1000).toFixed(2)} × ${(manifest.grid.groundExtentM.northSouth / 1000).toFixed(2)} km`
                      : `${manifest.grid.widthM / 1000} × ${manifest.grid.heightM / 1000} km`
                  }
                  sub="across × up"
                />
                <Stat
                  label="Detail"
                  value={
                    manifest.grid.groundCellSizeM
                      ? `${manifest.grid.groundCellSizeM.eastWest.toFixed(2)} × ${manifest.grid.groundCellSizeM.northSouth.toFixed(2)} m`
                      : `${manifest.grid.cellSizeM} m`
                  }
                  sub="each square on the map"
                />
                <Stat
                  label="Usable ground"
                  value={`${((manifest.validCellCount / manifest.totalCellCount) * 100).toFixed(1)}%`}
                  sub={'walks never cross the rest'}
                />
                <Stat
                  label="Lowest to highest"
                  value={`${Math.round(manifest.elevationRangeM[0]).toLocaleString('en-US')} to ${Math.round(manifest.elevationRangeM[1]).toLocaleString('en-US')} m`}
                />
              </dl>
            </Section>
            {v?.crossValidation?.checks.some((c) => c.status !== 'PASS') && (
              <Section>
                <StatusAlert tone="warn" title="Photos may sit about 3 m off">
                  Routes follow the ground data, not the photos.
                </StatusAlert>
              </Section>
            )}
            <Section className="pb-0">
              <Details ruled title="Technical details">
                <p>{manifest.title}</p>
                <p>
                  {manifest.grid.widthCells} × {manifest.grid.heightCells} cells
                  {manifest.grid.groundCellSizeM ? `, ${manifest.grid.cellSizeM} m projected` : ''}
                </p>
                {manifest.status === 'illustrative-demo' && (
                  <p className="mb-3 text-[13px] text-fg-2">
                    This surface is synthetic. It stands in for the Jezero HiRISE terrain model until that product is
                    downloaded and validated. No value here is a Mars measurement
                  </p>
                )}
                <p>
                  {manifest.status === 'illustrative-demo'
                    ? 'Synthetic surface, not a Mars measurement.'
                    : 'Measured HiRISE terrain, with slope derived from the elevation grid.'}
                </p>
                {terrainSource && <p className="mt-3 text-xs text-fg-3">{terrainSource.note}</p>}
                <p className="mt-1 text-xs text-fg-3">Georeference: {manifest.georeference.note}</p>
                {v && (
                  <Section title="Verification" className="px-0">
                    <ul className="space-y-1.5 text-[13px]">
                      <li className="flex justify-between gap-3">
                        <span className="text-fg-2">Grid checksum (SHA-256)</span>
                        <span className={v.checksum === 'verified' ? 'text-ok' : 'text-warn'}>
                          {v.checksum === 'verified' ? 'Verified at load' : 'Not checked'}
                        </span>
                      </li>
                      <li className="flex justify-between gap-3">
                        <span className="text-fg-2">Pipeline validation</span>
                        <span className={v.pipelineValidation === 'passed' ? 'text-ok' : 'text-bad'}>
                          {v.pipelineValidation === 'passed' ? 'Passed' : v.pipelineValidation}
                        </span>
                      </li>
                      {v.crossValidation?.checks.map((c) => (
                        <li key={c.id} className="flex justify-between gap-3">
                          <span className="text-fg-2">{c.id.split('-')[0]} cross-check</span>
                          <span className={c.status === 'PASS' ? 'text-ok' : 'text-warn'}>{c.status}</span>
                        </li>
                      ))}
                    </ul>
                    {v.crossValidation?.checks
                      .filter((c) => c.status !== 'PASS')
                      .map((c) => (
                        <StatusAlert key={c.id} tone="warn" title={`Unresolved: ${c.id}`} className="mt-3">
                          {c.summary}. Routing uses only the DTM, so routes are consistent with the elevation grid; the
                          offset affects how overlays line up with imagery. No correction is applied
                        </StatusAlert>
                      ))}
                  </Section>
                )}
              </Details>
            </Section>
            <Section className="pt-0">
              <Details ruled title="Charts">
                <Section className="px-0" title="How steep the ground is" aside={<SourceBadge id={manifest.slopeProvenanceId} />}>
                  <TerrainHistogram raster={raster} kind="slope" limitDeg={maxSlope} />
                </Section>
                <Section className="px-0" title="How high the ground is" aside={<SourceBadge id={manifest.elevationProvenanceId} />}>
                  <TerrainHistogram raster={raster} kind="elevation" />
                </Section>
              </Details>
            </Section>
          </>
        ) : null}
      </div>
    </>
  )
}
