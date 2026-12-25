import { create } from 'zustand'
import { services, type GridCoord, type TerrainSample } from '@/services'
import { checkPlacement, type PlacementProblem } from '@/utils/validation'
import { useMissionStore } from './missionStore'

export type View = 'control' | 'terrain' | 'simulation' | 'summary' | 'sources'
export const VIEWS: { id: View; label: string }[] = [
  { id: 'control', label: 'Plan' },
  { id: 'terrain', label: 'Terrain' },
  { id: 'simulation', label: 'Simulate' },
  { id: 'summary', label: 'Summary' },
  { id: 'sources', label: 'Sources' },
]

export type PlacementTarget = 'habitat' | 'destination' | 'stop'

/** Views that show the map beside the dock. */
export type MapView = Extract<View, 'control' | 'terrain' | 'simulation'>
const isMapView = (view: View): view is MapView => view === 'control' || view === 'terrain' || view === 'simulation'
export type DockTab = 'first' | 'second'
export type DockLayout = Record<MapView, { open: boolean; tab: DockTab }>
/** Resting heights of the dock when it is a bottom sheet (under 1024 px). */
export type Detent = 'peek' | 'half' | 'full'
export const VERTICAL_SCALES = [1, 2, 3] as const
export type VerticalScale = (typeof VERTICAL_SCALES)[number]

const DOCK_KEY = 'ausnox.dock.v2'
export const DEFAULT_DOCK: DockLayout = {
  control: { open: true, tab: 'first' },
  terrain: { open: true, tab: 'first' },
  simulation: { open: true, tab: 'first' },
}

/** The layout survives reloads when storage is available. It is a convenience, never required. */
export function loadDock(): DockLayout {
  const out = structuredClone(DEFAULT_DOCK)
  try {
    const saved = JSON.parse(window.localStorage.getItem(DOCK_KEY) ?? 'null') as Partial<DockLayout> | null
    for (const view of Object.keys(out) as MapView[]) {
      const v = saved?.[view]
      if (typeof v?.open === 'boolean') out[view].open = v.open
      if (v?.tab === 'first' || v?.tab === 'second') out[view].tab = v.tab
    }
  } catch {
    /* Unreadable or blocked storage: keep the defaults. */
  }
  return out
}
function saveDock(dock: DockLayout) {
  try {
    window.localStorage.setItem(DOCK_KEY, JSON.stringify(dock))
  } catch {
    /* Private mode or blocked storage: the layout simply is not remembered. */
  }
}

/** What a placement carries when it comes from a listed science waypoint (or the sample mission). */
export interface PlacementMeta {
  label: string
  waypointId: string | null
  durationMin: number
}

/** A refused placement, kept on screen until the planner confirms a snap or cancels. */
export interface PlacementIssue {
  target: PlacementTarget
  point: GridCoord
  /** Why the point was refused: missing data, or a measured slope above the mission limit. */
  validity: PlacementProblem
  /** Measured slope of the refused cell, when known. */
  slopeDeg: number | null
  /** Slope limit the point was checked against. */
  maxSlopeDeg: number
  /** Nearest usable cell (known slope at or below the limit), offered as an explicit choice. Never applied silently. */
  snap: GridCoord | null
  /** Ground distance to the snap cell, metres (Mars sphere, not grid metres). */
  snapDistanceM: number | null
  snapSlopeDeg: number | null
  meta: PlacementMeta | null
}

interface UiState {
  view: View
  mapMode: '2d' | '3d'
  placement: PlacementTarget | null
  placementIssue: PlacementIssue | null
  coordinateEntry: PlacementTarget | null
  inspected: TerrainSample | null
  basemapId: string
  overlays: Record<string, boolean>
  features: { coverage: boolean; grid: boolean; waypoints: boolean }
  provenanceId: string | null
  helpOpen: boolean
  /** Section of the Data sources page to scroll to once it renders (deep links from Help and the header). */
  sourcesSection: string | null
  /** Draw the route of the other mode on the map as well. */
  compare: boolean
  /** The dock beside the map: shown or hidden and which tab, remembered per map view. */
  dock: DockLayout
  /** Height of the dock where it is a bottom sheet. */
  detent: Detent
  /** Goes up when someone asks for a result. The route draws itself once per step, never on automatic recalculation. */
  revealSeq: number
  revealedAt: number
  /**
   * Focus map: the dock is hidden and the map takes the whole workspace. `dock` is left untouched
   * while it is on, so turning it off restores exactly the layout that was there before.
   */
  focusMode: boolean
  /** 3D vertical exaggeration. Visual only; every measurement stays tied to the source DEM. */
  verticalScale: VerticalScale
  /** Incremented to ask the map to fit the terrain footprint, or centre on a point. */
  focus: { seq: number; point: GridCoord | null }

  setView(view: View): void
  setMapMode(mode: UiState['mapMode']): void
  startPlacement(target: PlacementTarget): void
  cancelPlacement(): void
  /** Tries to place the active target. Returns true when the point was accepted. */
  attemptPlace(target: PlacementTarget, point: GridCoord, meta?: PlacementMeta | null): boolean
  confirmSnap(): void
  /** Loads the sample mission; a destination that fails the placement check opens the confirm-to-snap prompt. */
  loadSample(): void
  openCoordinateEntry(target: PlacementTarget | null): void
  /** Reads a cell. In Terrain this turns the panel to Surface, unless the caller asks to stay on its tab. */
  inspect(point: GridCoord | null, stay?: boolean): void
  setBasemap(id: string): void
  toggleOverlay(id: string, on?: boolean): void
  toggleFeature(key: keyof UiState['features']): void
  openProvenance(id: string | null): void
  setHelpOpen(open: boolean): void
  /** Opens the Data sources page, optionally at one section (an element id on that page). */
  openSources(section?: string | null): void
  clearSourcesSection(): void
  setCompare(compare: boolean): void
  setDockOpen(view: MapView, open: boolean): void
  /** Selects a tab and makes sure the dock is showing it. */
  setDockTab(view: MapView, tab: DockTab): void
  setDetent(detent: Detent): void
  /** Calculates on request and moves to Result. Stays put when an input is missing. */
  calculateMission(): void
  setFocusMode(on: boolean): void
  setVerticalScale(scale: VerticalScale): void
  focusMap(point?: GridCoord | null): void
}

const SNAP_SEARCH_M = 400

function apply(target: PlacementTarget, point: GridCoord, meta: PlacementMeta | null) {
  const mission = useMissionStore.getState()
  if (target === 'habitat') mission.setHabitat(point)
  else if (target === 'destination') {
    if (meta) mission.setDestination(point, meta.label, meta.waypointId, meta.durationMin)
    else mission.setDestination(point)
  } else if (meta) mission.addStop(point, meta.label, meta.waypointId, meta.durationMin)
  else mission.addStop(point)
}

/** Someone asked for a result: show it, and let the map draw it once. */
const reveal = (set: (fn: (s: UiState) => Partial<UiState>) => void) =>
  set((s) => ({ dock: { ...s.dock, control: { ...s.dock.control, tab: 'second' } }, detent: 'half', revealSeq: s.revealSeq + 1, revealedAt: performance.now() }))

/** True just after a result was asked for. Its arrival is then drawn in full. An edit ends that: the next result settles quickly. */
export const isRevealing = () => performance.now() - useUiStore.getState().revealedAt < 3000

const viewFromHash = (): View => {
  const id = window.location.hash.replace(/^#\/?/, '')
  return VIEWS.some((v) => v.id === id) ? (id as View) : 'control'
}

export const useUiStore = create<UiState>((set, get) => ({
  view: viewFromHash(),
  mapMode: '2d',
  placement: null,
  placementIssue: null,
  coordinateEntry: null,
  inspected: null,
  basemapId: services.mode === 'mock' ? 'schematic-base' : 'hirise-ortho',
  overlays: {},
  features: { coverage: true, grid: true, waypoints: true },
  provenanceId: null,
  helpOpen: false,
  sourcesSection: null,
  compare: false,
  dock: loadDock(),
  detent: 'half',
  revealSeq: 0,
  revealedAt: -Infinity,
  focusMode: false,
  verticalScale: 1,
  focus: { seq: 0, point: null },

  setView(view) {
    if (window.location.hash !== `#/${view}`) window.history.replaceState(null, '', `#/${view}`)
    set((s) => ({ view, detent: s.detent === 'full' ? 'half' : s.detent, placement: null, focusMode: false }))
  },
  setMapMode: (mapMode) => set({ mapMode }),
  startPlacement: (target) => set({ placement: target, placementIssue: null, detent: 'peek' }),
  cancelPlacement: () => set((s) => ({ placement: null, placementIssue: null, detent: s.placement ? 'half' : s.detent })),

  attemptPlace(target, point, meta = null) {
    const maxSlopeDeg = useMissionStore.getState().config.assumptions.maxSlopeDeg
    const check = checkPlacement(services.terrain, point, maxSlopeDeg)
    if (check.ok) {
      apply(target, point, meta)
      set((s) => ({ placement: null, placementIssue: null, coordinateEntry: null, detent: s.placement ? 'half' : s.detent }))
      return true
    }
    const snap = check.problem === 'unavailable' ? null : services.terrain.nearestValid(point, SNAP_SEARCH_M, maxSlopeDeg)
    // The choice waits in the dock (in Setup on Plan), so bring it into view with the map still visible.
    const { dock, view } = get()
    set({
      dock: { ...dock, ...(isMapView(view) ? { [view]: { ...dock[view], open: true } } : {}), control: { open: true, tab: 'first' } },
      detent: 'half',
      focusMode: false,
      placementIssue: {
        target,
        point,
        validity: check.problem,
        slopeDeg: check.sample.slopeDeg,
        maxSlopeDeg,
        snap,
        snapDistanceM: snap ? services.terrain.groundDistanceM(point, snap) : null,
        snapSlopeDeg: snap ? services.terrain.sample(snap).slopeDeg : null,
        meta,
      },
    })
    return false
  },
  confirmSnap() {
    const issue = get().placementIssue
    if (!issue?.snap) return
    const mission = useMissionStore.getState()
    const finishSample = issue.target === 'destination' && mission.sampleDestinationPending
    const meta = issue.meta ? { ...issue.meta, label: `${issue.meta.label} (nearest usable cell)` } : null
    apply(issue.target, issue.snap, meta)
    set({ placement: null, placementIssue: null, coordinateEntry: null })
    if (finishSample) {
      // The user confirmed the sample's adjusted destination: the sample is complete, calculate it.
      useMissionStore.setState({ isDemo: true })
      get().calculateMission()
    }
  },
  loadSample() {
    set({ placement: null, placementIssue: null })
    const outcome = useMissionStore.getState().loadDemo()
    if (outcome.status === 'needs-destination') {
      const { destination } = outcome
      get().attemptPlace('destination', destination.position, {
        label: destination.label,
        waypointId: destination.waypointId,
        durationMin: destination.durationMin,
      })
    } else reveal(set)
  },
  openCoordinateEntry: (target) => set({ coordinateEntry: target, placementIssue: null}),
  inspect: (point, stay) =>
    set((s) => ({
      inspected: point ? services.terrain.sample(point) : null,
      ...(point && !stay && s.view === 'terrain'
        ? { dock: { ...s.dock, terrain: { ...s.dock.terrain, tab: 'second' as const } }, detent: s.detent === 'peek' ? ('half' as const) : s.detent }
        : {}),
    })),
  setBasemap: (basemapId) => set({ basemapId }),
  toggleOverlay: (id, on) => set((s) => ({ overlays: { ...s.overlays, [id]: on ?? !s.overlays[id] } })),
  toggleFeature: (key) => set((s) => ({ features: { ...s.features, [key]: !s.features[key] } })),
  openProvenance: (provenanceId) => set({ provenanceId }),
  setHelpOpen: (helpOpen) => set({ helpOpen }),
  openSources(section = null) {
    get().setView('sources')
    set({ helpOpen: false, provenanceId: null, sourcesSection: section })
  },
  clearSourcesSection: () => set({ sourcesSection: null }),
  setCompare: (compare) => set({ compare }),
  setDockOpen(view, open) {
    const dock = { ...get().dock, [view]: { ...get().dock[view], open } }
    saveDock(dock)
    set({ dock })
  },
  setDockTab(view, tab) {
    const dock = { ...get().dock, [view]: { open: true, tab } }
    saveDock(dock)
    set((s) => ({ dock, detent: s.detent === 'peek' ? 'half' : s.detent }))
  },
  setDetent: (detent) => set({ detent }),
  calculateMission() {
    void useMissionStore.getState().calculate()
    // Validation runs synchronously, so a refusal is already known here.
    if (useMissionStore.getState().issues.length === 0) reveal(set)
  },
  setFocusMode: (focusMode) => set({ focusMode }),
  setVerticalScale: (verticalScale) => set({ verticalScale }),
  focusMap: (point = null) => set((s) => ({ focus: { seq: s.focus.seq + 1, point } })),
}))

useMissionStore.subscribe((s, before) => {
  if (s.config !== before.config) useUiStore.setState({ revealedAt: -Infinity })
})
