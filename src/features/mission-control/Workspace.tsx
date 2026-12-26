import { PanelLeftOpen } from 'lucide-react'
import { useEffect, useState, type CSSProperties } from 'react'
import { CoordinateBar, DemoMapTag, FocusMapButton, ImageryNotice, InspectedCell, MapLegend, MapTools, PlacementBanner, RegistrationTag } from '@/components/map/MapChrome'
import { MarsMap, type MapPadding } from '@/components/map/MarsMap'
import { TerrainView } from '@/components/map/TerrainView'
import { CameraMenu, SurfaceKey, SurfaceTools, ThreeOverlayError } from '@/components/map/three/ThreeChrome'
import { Deck } from '@/components/simulation/Deck'
import { Button } from '@/components/ui/button'
import { useIsRoomy, useIsShort, useIsWide } from '@/hooks/useMediaQuery'
import { useUiStore, VIEWS, type MapView } from '@/stores/uiStore'
import { cn } from '@/utils/cn'
import { prefersReducedMotion } from '@/utils/motion'
import { Dock, DOCK_CONTROL_ID, focusDockControl } from './Dock'
import { detentHeight, detentHeights } from './sheetDetents'

/** Matches the dock slide in index.css. */
const DOCK_SLIDE_MS = 360

/** True while any modal surface (dialog, sheet, popover) is open: Escape belongs to it, not to the map. */
const modalOpen = () => document.querySelector('[role="dialog"]') !== null

/**
 * The map workspace: the dock, the map as a window in the frame, and the daylight deck along the foot.
 *
 * From 1024 px, and on a phone held sideways, the dock sits beside the map. Otherwise it is a bottom sheet over it. Focus map hides the
 * dock without touching the saved layout, so leaving it restores that layout. The 2D map and, once opened,
 * the 3D scene stay mounted: switching modes, tabs or focus never rebuilds them.
 */
export function Workspace({ view }: { view: MapView }) {
  const wide = useIsWide()
  const roomy = useIsRoomy()
  const short = useIsShort()
  const mapMode = useUiStore((s) => s.mapMode)
  const focusMode = useUiStore((s) => s.focusMode)
  const dock = useUiStore((s) => s.dock[view])
  const detent = useUiStore((s) => s.detent)
  const deciding = useUiStore((s) => s.placementIssue !== null)
  const placing = useUiStore((s) => s.placement !== null && s.placementIssue === null)
  const setDockOpen = useUiStore((s) => s.setDockOpen)
  const sheeted = !wide && !focusMode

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
    const timer = setTimeout(() => setDocked(true), prefersReducedMotion() ? 0 : DOCK_SLIDE_MS)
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

  // A column of tools is taller than the map that a phone leaves above the sheet.
  const toolRow = !roomy || short
  const is3d = mapMode === '3d'
  // Room left clear when the map frames the terrain. A phone lets the tools overlap the edge instead.
  const padding: MapPadding = short
    ? { left: 16, right: 16, top: 12, bottom: 12 }
    : wide
    ? { left: 72, right: 24, top: 24, bottom: 68 }
    : { left: roomy ? 72 : 12, right: 12, top: roomy ? 24 : 12, bottom: sheeted
          ? // Above the sheet, and above the legend where there is height to spare for it.
            (px) => detentHeights(px, deciding)[detent === 'full' ? 'half' : detent] + (px > 500 ? 56 : 12)
          : 56 }
  const layersInDock = view === 'terrain' && open && dock.tab === 'first' && (wide || detent !== 'peek')
  const placementNote = (
    <div className="pointer-events-auto">
      <PlacementBanner compact={toolRow} />
    </div>
  )

  return (
    <div className="workspace">
      <h1 className="sr-only">{VIEWS.find((v) => v.id === view)!.label}</h1>
      <div
        className="stage"
        data-detent={sheeted ? detent : undefined}
        data-deciding={deciding || undefined}
        data-placing={placing || undefined}
        style={{ '--rest': sheeted ? detentHeight(detent, deciding) : '0px' } as CSSProperties}
      >
        <Dock view={view} wide={wide} open={open} />

        <div className={cn('map-window', wide && docked && 'map-window-docked')} id="map-workspace">
          <div className={is3d ? 'hidden' : 'absolute inset-0 z-0'} aria-hidden={is3d}>
            <MarsMap showWalker padding={padding} />
          </div>
          {threeMounted && (
            <div
              className={is3d ? 'absolute inset-0 z-0' : 'hidden'}
              // The camera centres on its canvas, so the canvas stops where the sheet starts.
              style={sheeted ? { bottom: `calc(${detentHeight(detent === 'full' ? 'half' : detent, deciding)} - 20px)` } : undefined}
              aria-hidden={!is3d}
            >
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
            <div className={cn('flex items-start gap-2', toolRow && 'flex-col')}>
              <MapTools showLayers={!layersInDock} row={toolRow} />
              {is3d && <SurfaceTools />}
            </div>
          </div>

          <div className="absolute top-3.5 right-3.5 z-20 flex gap-2 max-sm:flex-col-reverse">
            {is3d && <CameraMenu compact={!wide} />}
            <FocusMapButton compact={!roomy} />
          </div>

          <div className="pointer-events-none absolute inset-x-16 top-3.5 z-20 flex flex-col items-center gap-2 max-lg:top-16">
            {wide && !short && placementNote}
            <div className="pointer-events-auto">{is3d ? <ThreeOverlayError /> : <ImageryNotice />}</div>
          </div>

          {/* Lower-left: legend and source tags. Lower-right: the selected cell and the pointer readout. */}
          <div className="map-foot">
            {(!wide || short) && placementNote}
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="pointer-events-auto flex min-w-0 flex-wrap items-end gap-2">
                <MapLegend />
                {is3d && <SurfaceKey className="max-sm:hidden" />}
                <DemoMapTag />
                {!is3d && <RegistrationTag />}
              </div>
              <div className="pointer-events-auto ml-auto flex max-w-full min-w-0 flex-col items-end gap-2">
                <InspectedCell />
                <CoordinateBar quiet={focusMode || toolRow} className="max-w-[520px]" />
              </div>
            </div>
          </div>
        </div>
      </div>
      <Deck />
    </div>
  )
}
