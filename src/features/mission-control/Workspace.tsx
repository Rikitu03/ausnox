import { PanelLeftOpen } from 'lucide-react'
import { useEffect, useState } from 'react'
import { CoordinateBar, DemoMapTag, FocusMapButton, ImageryNotice, InspectedCell, MapLegend, MapTools, PlacementBanner, RegistrationTag } from '@/components/map/MapChrome'
import { MarsMap, type MapPadding } from '@/components/map/MarsMap'
import { TerrainView } from '@/components/map/TerrainView'
import { CameraMenu, SurfaceKey, SurfaceTools, ThreeOverlayError } from '@/components/map/three/ThreeChrome'
import { Deck } from '@/components/simulation/Deck'
import { Button } from '@/components/ui/button'
import { useIsRoomy, useIsWide } from '@/hooks/useMediaQuery'
import { useUiStore, VIEWS, type MapView } from '@/stores/uiStore'
import { cn } from '@/utils/cn'
import { Dock, DOCK_CONTROL_ID, focusDockControl } from './Dock'

/** Matches the dock slide in index.css. */
const DOCK_SLIDE_MS = 360

/** True while any modal surface (dialog, sheet, popover) is open: Escape belongs to it, not to the map. */
const modalOpen = () => document.querySelector('[role="dialog"]') !== null

/**
 * The map workspace: the dock, the map as a window in the frame, and the daylight deck along the foot.
 *
 * From 1024 px the dock sits beside the map. Below that it is a bottom sheet over it. Focus map hides the
 * dock without touching the saved layout, so leaving it restores that layout. The 2D map and, once opened,
 * the 3D scene stay mounted: switching modes, tabs or focus never rebuilds them.
 */
export function Workspace({ view }: { view: MapView }) {
  const wide = useIsWide()
  const roomy = useIsRoomy()
  const mapMode = useUiStore((s) => s.mapMode)
  const focusMode = useUiStore((s) => s.focusMode)
  const dock = useUiStore((s) => s.dock[view])
  const detent = useUiStore((s) => s.detent)
  const setDockOpen = useUiStore((s) => s.setDockOpen)

  // Mount the 3D viewer the first time it is asked for, then keep it: the scene, camera and GPU
  // buffers survive 2D and back. It renders nothing while hidden.
  const [threeMounted, setThreeMounted] = useState(mapMode === '3d')
  if (mapMode === '3d' && !threeMounted) setThreeMounted(true)

  // The dock slides over the map, which changes size once: before the dock leaves, and after it has arrived.
  const open = !focusMode && (!wide || dock.open)
  const [docked, setDocked] = useState(open)
  if (!open && docked) setDocked(false)
  useEffect(() => {
    if (!open) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = setTimeout(() => setDocked(true), reduce ? 0 : DOCK_SLIDE_MS)
    return () => clearTimeout(timer)
  }, [open])

  // Escape, in order: an open dialog or popover (handled by it), placement, a raised sheet, focus map.
  // Listening in the window capture phase runs before Radix's own document listeners, so an open
  // dialog is still in the DOM when checked, and a tooltip that happens to be showing (it would
  // swallow the key) never stops Escape from leaving focus map.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      const ui = useUiStore.getState()
      if (ui.coordinateEntry || modalOpen()) return
      if (ui.placement || ui.placementIssue) return ui.cancelPlacement()
      if (ui.focusMode) return ui.setFocusMode(false)
      if (!wide && ui.detent !== 'peek') {
        ui.setDetent('peek')
        focusDockControl()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [wide])

  const is3d = mapMode === '3d'
  // Room left clear when the map frames the terrain. A phone lets the tools overlap the edge instead.
  const padding: MapPadding = wide
    ? { left: 72, right: 24, top: 24, bottom: 68 }
    : { left: roomy ? 72 : 12, right: 12, top: roomy ? 24 : 12, bottom: Math.round(window.innerHeight * 0.33) }
  const layersInDock = view === 'terrain' && open && dock.tab === 'first' && (wide || detent !== 'peek')
  const placementNote = (
    <div className="pointer-events-auto">
      <PlacementBanner />
    </div>
  )

  return (
    <div className="workspace">
      <h1 className="sr-only">{VIEWS.find((v) => v.id === view)!.label}</h1>
      <div className="stage" data-detent={wide || focusMode ? undefined : detent}>
        <Dock view={view} wide={wide} open={open} />

        <div className={cn('map-window', wide && docked && 'map-window-docked')} id="map-workspace">
          <div className={is3d ? 'hidden' : 'absolute inset-0 z-0'} aria-hidden={is3d}>
            <MarsMap showWalker padding={padding} />
          </div>
          {threeMounted && (
            <div className={is3d ? 'absolute inset-0 z-0' : 'hidden'} aria-hidden={!is3d}>
              <TerrainView />
            </div>
          )}

          <div className="pointer-events-none absolute top-3.5 left-3.5 z-10 flex flex-col items-start gap-2 [&>*]:pointer-events-auto">
            {wide && !dock.open && !focusMode && (
              <Button
                id={DOCK_CONTROL_ID}
                aria-label="Show mission panel"
                aria-expanded={false}
                aria-controls="dock"
                className="bg-surface shadow-float"
                onClick={() => {
                  setDockOpen(view, true)
                  focusDockControl()
                }}
              >
                <PanelLeftOpen />
                <span aria-hidden>Mission panel</span>
              </Button>
            )}
            <div className="flex items-start gap-2">
              <MapTools showLayers={!layersInDock} />
              {is3d && <SurfaceTools />}
            </div>
          </div>

          <div className="absolute top-3.5 right-3.5 z-20 flex gap-2">
            {is3d && <CameraMenu compact={!wide} />}
            <FocusMapButton compact={!roomy} />
          </div>

          <div className="pointer-events-none absolute inset-x-16 top-3.5 z-20 flex flex-col items-center gap-2 max-lg:top-16">
            {wide && placementNote}
            <div className="pointer-events-auto">{is3d ? <ThreeOverlayError /> : <ImageryNotice />}</div>
          </div>

          {/* Lower-left: legend and source tags. Lower-right: the selected cell and the pointer readout. */}
          <div className="map-foot">
            {!wide && placementNote}
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="pointer-events-auto flex min-w-0 flex-wrap items-end gap-2">
                <MapLegend />
                {is3d && <SurfaceKey />}
                <DemoMapTag />
                {!is3d && <RegistrationTag />}
              </div>
              <div className="pointer-events-auto ml-auto flex max-w-full min-w-0 flex-col items-end gap-2">
                <InspectedCell />
                <CoordinateBar quiet={focusMode || !roomy} className="max-w-[520px]" />
              </div>
            </div>
          </div>
        </div>
      </div>
      <Deck />
    </div>
  )
}
