import { ChevronUp, Crosshair, Layers, Maximize2, Minimize2, Minus, Plus, RefreshCw, Scan, X } from 'lucide-react'
import { Popover } from 'radix-ui'
import { useState, type FormEvent } from 'react'
import { Details, StatusAlert } from '@/components/layout/primitives'
import { KindBadge, SourceBadge } from '@/components/provenance/Provenance'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/controls'
import { Dialog, Tooltip } from '@/components/ui/overlay'
import { services, type GridCoord } from '@/services'
import { useDataStore } from '@/stores/dataStore'
import { useMapStore } from '@/stores/mapStore'
import { useUiStore, type PlacementTarget } from '@/stores/uiStore'
import { cn } from '@/utils/cn'
import { formatDegrees, formatGeo, formatGrid, formatMetres } from '@/utils/format'
import { slopeWord } from '@/utils/plain'
import { placementIssue, validityIssue } from '@/utils/validation'
import { LayerControls, LayerLegend } from './LayerControls'
import { ThreeLegendNotes } from './three/ThreeChrome'

export const TARGET_LABEL: Record<PlacementTarget, string> = {
  habitat: 'habitat',
  destination: 'destination',
  stop: 'science stop',
}

const float = 'rounded-card bg-surface shadow-float'

function ToolButton({ label, onClick, pressed, children }: { label: string; onClick?: () => void; pressed?: boolean; children: React.ReactNode }) {
  return (
    <Tooltip label={label} side="right">
      <Button
        variant="ghost"
        size="icon"
        aria-label={label}
        aria-pressed={pressed}
        onClick={onClick}
        className={cn('text-[13px] font-semibold', pressed ? 'bg-accent text-accent-ink hover:bg-accent/90 hover:text-accent-ink' : 'text-fg')}
      >
        {children}
      </Button>
    </Tooltip>
  )
}

/** Shared zoom, fit and layer controls for both renderers. */
export function MapTools({ className, showLayers, row }: { className?: string; showLayers: boolean; row?: boolean }) {
  const map = useMapStore((s) => s.map)
  const three = useMapStore((s) => s.threeControls)
  const mode = useUiStore((s) => s.mapMode)
  const focusMap = useUiStore((s) => s.focusMap)
  return (
    <div className={cn(float, 'flex p-1', !row && 'flex-col', className)} role="toolbar" aria-label="Map tools" aria-orientation={row ? 'horizontal' : 'vertical'}>
        <ToolButton label="Zoom in" onClick={() => mode === '3d' ? three?.zoom(0.8) : map?.zoomIn()}>
          <Plus />
        </ToolButton>
        <ToolButton label="Zoom out" onClick={() => mode === '3d' ? three?.zoom(1.25) : map?.zoomOut()}>
          <Minus />
        </ToolButton>
        <ToolButton label="Fit terrain coverage" onClick={() => focusMap()}>
          <Scan />
        </ToolButton>
        <span className={row ? 'mx-1 my-1.5 border-l border-line' : 'mx-1.5 my-1 border-t border-line'} aria-hidden />
        {showLayers && (
          <Popover.Root>
            <Tooltip label="Map layers" side="right">
              <Popover.Trigger asChild>
                <Button variant="ghost" size="icon" aria-label="Map layers" className="text-fg">
                  <Layers />
                </Button>
              </Popover.Trigger>
            </Tooltip>
            <Popover.Portal>
              <Popover.Content
                side="right"
                align="start"
                sideOffset={10}
                collisionPadding={12}
                className="anim-fade z-[1000] max-h-[min(560px,calc(100dvh-140px))] w-[min(340px,calc(100vw-80px))] overflow-y-auto rounded-panel bg-surface shadow-pop p-4"
              >
                <LayerControls />
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        )}
        <ToolButton label="3D terrain view" pressed={mode === '3d'} onClick={() => useUiStore.getState().setMapMode(mode === '3d' ? '2d' : '3d')}>
          <span aria-hidden>3D</span>
        </ToolButton>
    </div>
  )
}

const LINE_KEY = [
  { label: 'Walk out', line: 'border-t-[3px] border-out' },
  { label: 'Walk back', line: 'border-t-[3px] border-dashed border-ret' },
  { label: 'Edge of the mapped area', line: 'border-t-[1.5px] border-dashed border-fg-2' },
]

/** Always-available key to lines, markers, active overlays and their sources. Opens upward from the lower-left corner. */
export function MapLegend({ className }: { className?: string }) {
  const layers = useDataStore((s) => s.layers)
  const overlays = useUiStore((s) => s.overlays)
  const basemapId = useUiStore((s) => s.basemapId)
  const mode = useUiStore((s) => s.mapMode)
  const basemap = layers.find((l) => l.id === basemapId)
  const active = layers.filter((l) => l.role === 'overlay' && overlays[l.id])
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          className={cn(float, 'tap group flex h-9 shrink-0 items-center gap-2 px-3 text-[13px] text-fg transition-colors duration-150 hover:bg-raised', className)}
        >
          Legend
          <ChevronUp className="size-4 text-fg-3 transition-transform duration-150 group-data-[state=open]:rotate-180" aria-hidden />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="start"
          sideOffset={8}
          collisionPadding={12}
          aria-label="Map legend"
          className="anim-fade z-[1000] max-h-[min(520px,calc(100dvh-160px))] w-[min(300px,calc(100vw-24px))] space-y-3 overflow-y-auto rounded-panel bg-surface shadow-pop p-3 text-[13px]"
        >
          {mode === '3d' ? (
            <ThreeLegendNotes />
          ) : (
            basemap && (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span>{basemap.title}</span>
                  <SourceBadge id={basemap.provenanceId} kind={basemap.illustrative ? 'illustrative' : undefined} />
                </div>
                {basemap.illustrative && <p className="mt-1 text-xs text-fg-3">An invented landscape, not a NASA picture</p>}
                {basemap.caveat && (
                  <Details title="Good to know">
                    <p className="text-xs">{basemap.caveat}</p>
                  </Details>
                )}
                <BasemapAttribution className="mt-1" />
              </div>
            )
          )}
          <ul className="space-y-1.5 border-t border-line pt-3">
            {LINE_KEY.map((k) => (
              <li key={k.label} className="flex items-center gap-2.5 text-fg-2">
                <span className={cn('w-6 shrink-0', k.line)} aria-hidden />
                {k.label}
              </li>
            ))}
            <li className="flex items-center gap-2.5 text-fg-2">
              <span className="hatch size-3 shrink-0 rounded-[3px] border border-line-strong bg-raised" aria-hidden />
              No data, or slope unknown
            </li>
          </ul>
          <ul className="grid grid-cols-2 gap-x-2 gap-y-1.5 text-fg-2">
            <li className="flex items-center gap-2">
              <span className="size-3 rounded-[4px] bg-fg" aria-hidden />
              Habitat
            </li>
            <li className="flex items-center gap-2">
              <span className="size-3 rounded-full bg-science" aria-hidden />
              Destination
            </li>
            <li className="flex items-center gap-2">
              <span className="size-3 rounded-full border-[1.5px] border-fg" aria-hidden />
              Science stop
            </li>
            <li className="flex items-center gap-2">
              <span className="size-2.5 rotate-45 rounded-[2px] border-[1.5px] border-science" aria-hidden />
              Place to visit
            </li>
          </ul>
          {mode === '2d' &&
            active.map((l) => (
              <div key={l.id} className="border-t border-line pt-3">
                <div className="flex items-center justify-between gap-2">
                  <span>{l.title}</span>
                  <SourceBadge id={l.provenanceId} kind={l.illustrative ? 'illustrative' : undefined} />
                </div>
                <LayerLegend layer={l} />
              </div>
            ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

/**
 * Focus map: hides every panel so the map takes the whole workspace, and brings the saved layout back
 * on exit. Escape also exits; the workspace handles it so it never fights an open dialog.
 */
export function FocusMapButton({ compact }: { compact: boolean }) {
  const on = useUiStore((s) => s.focusMode)
  const set = useUiStore((s) => s.setFocusMode)
  const label = on ? 'Exit focus map' : 'Focus map'
  return (
    <Tooltip label={on ? 'Bring the panel back' : 'Hide the panel and show only the map'} side="bottom">
      <Button
        aria-pressed={on}
        aria-label={label}
        aria-keyshortcuts={on ? 'Escape' : undefined}
        size={compact ? 'icon' : 'md'}
        onClick={() => set(!on)}
        className={cn('border-transparent bg-surface shadow-float')}
      >
        {on ? <Minimize2 className="text-accent" aria-hidden /> : <Maximize2 aria-hidden />}
        {!compact && <span aria-hidden>{on ? 'Exit focus' : 'Focus map'}</span>}
        {!compact && on && (
          <kbd className="key" aria-hidden>
            Esc
          </kbd>
        )}
      </Button>
    </Tooltip>
  )
}

/** The selected terrain cell, lower-right on the map, with its source. Cleared with its close button. */
export function InspectedCell({ className }: { className?: string }) {
  const inspected = useUiStore((s) => s.inspected)
  const issue = useUiStore((s) => s.placementIssue)
  const inspect = useUiStore((s) => s.inspect)
  const manifest = useDataStore((s) => s.manifest)
  if (!inspected || issue) return null
  return (
    <div className={cn(float, 'anim-fade w-[min(320px,100%)] py-1.5 pr-1.5 pl-3 text-xs', className)} role="status">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium text-fg">
          This spot
        </span>
        <div className="flex items-center gap-1">
          <SourceBadge id={manifest?.elevationProvenanceId ?? 'usgs-hirise-dtm'} />
          <Button variant="ghost" size="icon-sm" aria-label="Clear selected spot" className="size-7" onClick={() => inspect(null)}>
            <X />
          </Button>
        </div>
      </div>
      <p className="num pr-1.5 pb-0.5 text-fg-2">
        <span className="block text-fg">
          {inspected.slopeDeg === null ? (validityIssue(inspected.validity) ?? 'Slope unknown') : `${formatDegrees(inspected.slopeDeg)} slope, ${slopeWord(inspected.slopeDeg)}`}
        </span>
        {inspected.elevationM !== null && `Height ${formatMetres(inspected.elevationM, 1)}`}
        {inspected.geo && (
          <span className="block">
            {formatGeo(inspected.geo.lonEast, 'lon')}, {formatGeo(inspected.geo.latNorth, 'lat')}
          </span>
        )}
      </p>
    </div>
  )
}

const NICE = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000]

/**
 * Pointer readout and scale. The scale is measured on the Mars sphere (R = 3,396,190 m) east-west at
 * the map centre, never an Earth scale. North-south the equirectangular map is 1/cos(lat) longer.
 */
export function CoordinateBar({ className, quiet }: { className?: string; quiet?: boolean }) {
  const hover = useMapStore((s) => s.hover)
  const metresPerPx = useMapStore((s) => s.metresPerPx)
  const inspected = useUiStore((s) => s.inspected)
  const georef = useDataStore((s) => s.manifest?.georeference.kind)
  const mode = useUiStore((s) => s.mapMode)
  const issueOpen = useUiStore((s) => s.placementIssue !== null)
  // While the selected-cell card is up it carries the selection; this bar then reads the pointer only.
  const cardShown = inspected !== null && !issueOpen
  const sample = hover ?? (cardShown ? null : inspected)
  // A perspective view has no single scale; the bar belongs to the flat map only.
  const pxPerM = metresPerPx && mode === '2d' ? 1 / metresPerPx : null
  const length = pxPerM ? ([...NICE].reverse().find((n) => n * pxPerM <= 110) ?? NICE[0]!) : null
  const issue = sample ? validityIssue(sample.validity) : null
  // Focus map drops the hint text; with no scale and no cell there is then nothing to show.
  if ((quiet || cardShown) && !sample && length === null) return null
  return (
    <div className={cn(float, 'flex h-9 items-center gap-4 overflow-hidden px-3 text-xs text-fg-2', className)}>
      {length !== null && pxPerM !== null && (
        <div className="flex shrink-0 items-center gap-2" aria-label={`Map scale: bar is ${length} metres on Mars, east-west`}>
          <span className="block h-1.5 border-x border-b border-fg-2" style={{ width: length * pxPerM }} aria-hidden />
          <span className="num">{length >= 1000 ? `${length / 1000} km` : `${length} m`}</span>
        </div>
      )}
      {pxPerM !== null && (sample || !(quiet || cardShown)) && <div className="h-4 w-px shrink-0 bg-line-strong" aria-hidden />}
      {sample ? (
        <div className="num flex min-w-0 items-center gap-4 whitespace-nowrap">
          <span className="hidden lg:inline" title="Grid metres from the south-west corner of the terrain grid">
            x {formatGrid(sample.grid.x)}, y {formatGrid(sample.grid.y)}
          </span>
          {sample.geo && (
            <span className="hidden md:inline">
              {formatGeo(sample.geo.lonEast, 'lon')}, {formatGeo(sample.geo.latNorth, 'lat')}
              {georef === 'nominal-demo' && <span className="text-fg-3"> nominal</span>}
            </span>
          )}
          {issue ? (
            <span className="truncate text-fg">
              {sample.validity === 'slope-unknown'
                ? `Height ${formatMetres(sample.elevationM, 1)}, slope unknown`
                : issue}
            </span>
          ) : (
            <span className="text-fg">
              {formatDegrees(sample.slopeDeg)} slope, height {formatMetres(sample.elevationM, 1)}
            </span>
          )}
        </div>
      ) : quiet || cardShown ? null : (
        <span className="truncate">Tap the map to check a spot</span>
      )}
    </div>
  )
}

/** Instructions while placing. A refused spot is answered in the dock, not over the map. */
export function PlacementBanner({ compact }: { compact?: boolean }) {
  const target = useUiStore((s) => (s.placementIssue ? null : s.placement))
  const cancel = useUiStore((s) => s.cancelPlacement)
  const openEntry = useUiStore((s) => s.openCoordinateEntry)
  return (
    <div role="status">
      {target && (
        <div className={cn(float, 'anim-rise flex max-w-[460px] items-center', compact ? 'gap-1.5 py-1 pr-1 pl-3' : 'gap-3 p-3 pl-4')}>
          <p className="min-w-0 flex-1 text-[13px]">
            <span className="font-medium">Tap the map to place the {TARGET_LABEL[target]}</span>
            <span className={compact ? 'sr-only' : 'block text-xs text-fg-2'}> Red ground is too steep. Escape cancels.</span>
          </p>
          <Button size="sm" onClick={() => openEntry(target)}>
            Enter coordinates
          </Button>
          <Button size="icon-sm" variant="ghost" aria-label="Cancel placement" onClick={cancel}>
            <X />
          </Button>
        </div>
      )}
    </div>
  )
}

/** Keyboard alternative to clicking the map: type grid metres or nominal longitude/latitude. */
export function CoordinateEntryDialog() {
  const target = useUiStore((s) => s.coordinateEntry)
  const close = () => useUiStore.getState().openCoordinateEntry(null)
  const attemptPlace = useUiStore((s) => s.attemptPlace)
  const confirmSnap = useUiStore((s) => s.confirmSnap)
  const issue = useUiStore((s) => s.placementIssue)
  const manifest = useDataStore((s) => s.manifest)
  const [mode, setMode] = useState<'grid' | 'geo'>('grid')
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [shown, setShown] = useState(target)
  // Each opening starts empty, so numbers typed for one point never run into the next.
  if (shown !== target) {
    setShown(target)
    setA('')
    setB('')
    setError(null)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!target) return
    const n1 = Number(a)
    const n2 = Number(b)
    if (a.trim() === '' || b.trim() === '' || !Number.isFinite(n1) || !Number.isFinite(n2)) {
      return setError('Enter a number in both fields')
    }
    let point: GridCoord | null = { x: n1, y: n2 }
    if (mode === 'geo') point = services.terrain.fromGeo({ lonEast: n1, latNorth: n2 })
    if (!point) return setError('Ground data has not loaded, so longitude and latitude cannot be used yet')
    setError(null)
    // On refusal the dialog stays open and shows the reason plus the snap choice.
    useUiStore.setState({ placement: target })
    attemptPlace(target, point)
  }

  const labels = mode === 'grid' ? (['x, metres east', 'y, metres north'] as const) : (['Longitude, degrees east', 'Latitude, degrees north'] as const)
  const verified = manifest?.georeference.kind === 'verified'
  const geoRange = (() => {
    if (!manifest) return null
    const sw = services.terrain.toGeo({ x: 0, y: 0 })
    const ne = services.terrain.toGeo({ x: manifest.grid.widthM, y: manifest.grid.heightM })
    return sw && ne ? `${sw.lonEast.toFixed(5)}–${ne.lonEast.toFixed(5)}° E, ${sw.latNorth.toFixed(5)}–${ne.latNorth.toFixed(5)}° N` : null
  })()
  const range = manifest
    ? mode === 'grid'
      ? verified
        ? `Counted from the bottom left corner. x 0 to ${manifest.grid.widthM}, y 0 to ${manifest.grid.heightM}. East to west, these run about 5% longer than metres on the ground`
        : `Counted from the bottom left corner. x 0 to ${manifest.grid.widthM}, y 0 to ${manifest.grid.heightM}`
      : verified
        ? `The mapped area is ${geoRange} (planetocentric, Mars 2000)`
        : 'Example positions, not real Mars locations'
    : 'Ground data has not loaded'

  return (
    <Dialog
      open={target !== null}
      onOpenChange={(o) => {
        if (!o) {
          close()
          useUiStore.getState().cancelPlacement()
          setError(null)
        }
      }}
      title={target ? `Enter ${TARGET_LABEL[target]} coordinates` : 'Enter coordinates'}
      description="Use this instead of selecting a spot on the map"
      fallbackFocus={() => document.getElementById('dock-control')}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Segmented
          label="Coordinate type"
          value={mode}
          onChange={(m) => {
            setMode(m)
            setA('')
            setB('')
            setError(null)
          }}
          options={[
            { value: 'grid', label: 'Metres on the map' },
            { value: 'geo', label: 'Longitude and latitude' },
          ]}
        />
        <div className="grid grid-cols-2 gap-3">
          {[
            [labels[0], a, setA] as const,
            [labels[1], b, setB] as const,
          ].map(([label, value, set], i) => (
            <label key={label} className="block text-[13px] text-fg-2">
              {label}
              <input
                autoFocus={i === 0}
                inputMode="decimal"
                value={value}
                onChange={(e) => set(e.target.value)}
                aria-invalid={error ? true : undefined}
                aria-describedby="coord-help"
                className="num tap mt-1 h-9 w-full rounded-ctl border border-edge bg-surface px-2.5 text-[13px] text-fg outline-none focus:border-accent focus:shadow-[0_0_0_1px_var(--color-accent)]"
              />
            </label>
          ))}
        </div>
        <p id="coord-help" className="text-xs text-fg-3">
          {range}
        </p>
        {error && (
          <p role="alert" className="text-[13px] text-bad">
            {error}
          </p>
        )}
        {issue && (
          <StatusAlert
            live
            tone="warn"
            title="That location cannot be used"
            action={
              issue.snap && (
                <Button size="sm" variant="primary" className="h-auto min-h-8 whitespace-normal py-2 text-left" onClick={confirmSnap}>
                  Use nearest usable spot, {formatMetres(issue.snapDistanceM, 0)} away
                </Button>
              )
            }
          >
            {placementIssue(issue.validity, issue.slopeDeg, issue.maxSlopeDeg)}
            {issue.snap && (
              <span className="num block">
                Nearest usable spot: x {formatGrid(issue.snap.x)}, y {formatGrid(issue.snap.y)}
                {issue.snapSlopeDeg !== null ? `, slope ${formatDegrees(issue.snapSlopeDeg)}` : ''}
              </span>
            )}
          </StatusAlert>
        )}
        <div className="flex justify-end gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              close()
              useUiStore.getState().cancelPlacement()
            }}
          >
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Place {target ? TARGET_LABEL[target] : ''}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

/** Shown over the map when the basemap cannot be drawn. Terrain data keeps working. */
export function ImageryNotice({ className }: { className?: string }) {
  const basemapId = useUiStore((s) => s.basemapId)
  const entry = useDataStore((s) => s.imagery[basemapId])
  const terrainError = useDataStore((s) => s.terrainError)
  const load = useDataStore((s) => s.loadImagery)
  const init = useDataStore((s) => s.init)
  const setBasemap = useUiStore((s) => s.setBasemap)
  const hasRelief = useDataStore((s) => s.layers.some((l) => l.id === 'dtm-hillshade' && l.availability === 'available'))
  if (terrainError) {
    return (
      <StatusAlert
        live
        tone="bad"
        title="Ground data did not load"
        className={cn('w-[min(420px,calc(100vw-24px))] max-w-full bg-surface', className)}
        action={
          <Button size="sm" onClick={() => void init()}>
            <RefreshCw />
            Try again
          </Button>
        }
      >
        <p>You cannot plan a walk until it does.</p>
        <Details title="Exact finding">
          <p>{terrainError.detail}</p>
        </Details>
      </StatusAlert>
    )
  }
  if (entry?.state !== 'error') return null
  return (
    <StatusAlert
      live
      tone="warn"
      title="The map picture did not load"
      className={cn('w-[min(420px,calc(100vw-24px))] max-w-full bg-surface', className)}
      action={
        <>
          <Button size="sm" onClick={() => void load(basemapId, true)}>
            <RefreshCw />
            Try again
          </Button>
          {hasRelief && basemapId !== 'dtm-hillshade' && (
            <Button size="sm" variant="ghost" onClick={() => setBasemap('dtm-hillshade')}>
              Use shaded relief
            </Button>
          )}
        </>
      }
    >
      <p>Planning still works. Only the picture is missing.</p>
      <Details title="Exact finding">
        <p>{entry.error.detail}</p>
      </Details>
    </StatusAlert>
  )
}

/** Credit line for the active basemap (Mars Trek layers carry their NASA attribution). */
export function BasemapAttribution({ className }: { className?: string }) {
  const basemapId = useUiStore((s) => s.basemapId)
  const entry = useDataStore((s) => s.imagery[basemapId])
  if (entry?.state !== 'ready' || entry.imagery.type !== 'tiles') return null
  return <p className={cn('text-[11px] leading-snug text-fg-3', className)}>Imagery: {entry.imagery.attribution}</p>
}

/** Compact on-map reminder of the unresolved overlay registration (X2b) while imagery is shown. */
export function RegistrationTag({ className }: { className?: string }) {
  const basemapId = useUiStore((s) => s.basemapId)
  const layer = useDataStore((s) => s.layers.find((l) => l.id === basemapId))
  const entry = useDataStore((s) => s.imagery[basemapId])
  if (!layer?.caveat || entry?.state !== 'ready' || entry.imagery.type !== 'tiles') return null
  return (
    <Tooltip label={layer.caveat} side="top">
      <div tabIndex={0} className={cn(float, 'flex h-9 items-center gap-2 px-2.5 text-xs text-fg-2 ', className)}>
        <Crosshair className="size-3.5 shrink-0 text-warn" aria-hidden />
        <span className="hidden sm:inline">{basemapId === 'hirise-ortho' ? 'Photo may sit 3 m off' : 'Picture for context'}</span>
        <span className="sr-only">{layer.caveat}</span>
      </div>
    </Tooltip>
  )
}

export function DemoMapTag({ className }: { className?: string }) {
  const status = useDataStore((s) => s.manifest?.status)
  if (status !== 'illustrative-demo') return null
  return (
    <div className={cn(float, 'flex h-9 items-center gap-2 px-2.5 text-xs text-fg-2', className)}>
      <KindBadge kind="illustrative" />
      <span className="hidden sm:inline">Invented ground, not Mars</span>
    </div>
  )
}
