import { PanelLeftClose } from 'lucide-react'
import { Tabs } from 'radix-ui'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/overlay'
import { PlacementNotice } from '@/features/mission-planner/PlacementNotice'
import { PlannerPanel } from '@/features/mission-planner/PlannerPanel'
import { SimulationControlPanel, SimulationEventsPanel } from '@/features/mission-simulation/SimulationPanels'
import { LayersPanel, TerrainInspectorPanel } from '@/features/terrain-explorer/TerrainPanels'
import { useUiStore, type DockTab, type MapView } from '@/stores/uiStore'
import { cn } from '@/utils/cn'
import { MissionStatusPanel } from './MissionStatusPanel'

interface Page {
  tab: string
  /** Accessible name of the panel. The tab itself uses one short word. */
  label: string
  node: ReactNode
}

const PAGES: Record<MapView, Record<DockTab, Page>> = {
  control: {
    first: { tab: 'Setup', label: 'Mission planner', node: <PlannerPanel /> },
    second: { tab: 'Result', label: 'Mission status', node: <MissionStatusPanel /> },
  },
  terrain: {
    first: { tab: 'Layers', label: 'Layers and science', node: <LayersPanel /> },
    second: { tab: 'Surface', label: 'Terrain', node: <TerrainInspectorPanel /> },
  },
  simulation: {
    first: { tab: 'Playback', label: 'Mission simulation', node: <SimulationControlPanel /> },
    second: { tab: 'Timeline', label: 'Mission timeline', node: <SimulationEventsPanel /> },
  },
}
const TABS = ['first', 'second'] as const

/**
 * Whichever control currently hides, shows or resizes the dock. Focus goes here when the dock closes, and
 * after a dialog whose opener is gone.
 */
export const DOCK_CONTROL_ID = 'dock-control'
export const focusDockControl = () => requestAnimationFrame(() => document.getElementById(DOCK_CONTROL_ID)?.focus())

/**
 * The one panel of the map views, with two tabs. Beside the map from 1024 px up; a bottom sheet below that.
 *
 * Both pages stay mounted, so typed values and scroll positions survive tab changes and closing. A page or
 * dock that is out of sight has `visibility: hidden`, so it can never hold keyboard focus.
 */
export function Dock({ view, wide, open }: { view: MapView; wide: boolean; open: boolean }) {
  const { tab } = useUiStore((s) => s.dock[view])
  const detent = useUiStore((s) => s.detent)
  const setDockTab = useUiStore((s) => s.setDockTab)
  const setDockOpen = useUiStore((s) => s.setDockOpen)
  const setDetent = useUiStore((s) => s.setDetent)
  const pagesShown = open && (wide || detent !== 'peek')

  return (
    <Tabs.Root
      id="dock"
      value={tab}
      onValueChange={(t) => setDockTab(view, t as DockTab)}
      data-detent={wide ? undefined : detent}
      className={cn(wide ? 'dock' : 'sheet', !open && 'dock-away')}
      style={{ visibility: open ? 'visible' : 'hidden' }}
    >
      {!wide && (
        <button
          type="button"
          id={DOCK_CONTROL_ID}
          className="sheet-handle"
          aria-label={detent === 'full' ? 'Collapse mission panel' : 'Expand mission panel'}
          aria-expanded={detent !== 'peek'}
          aria-controls="dock-pages"
          onClick={() => setDetent(detent === 'peek' ? 'half' : detent === 'half' ? 'full' : 'peek')}
        />
      )}
      <div className="flex shrink-0 items-center gap-2">
        <Tabs.List className="dock-tabs" data-tab={tab} aria-label="Panel">
          {TABS.map((t) => (
            // A click also reopens a sheet that is down, including on the tab already selected.
            <Tabs.Trigger key={t} value={t} className="tap" onClick={() => setDockTab(view, t)}>
              {PAGES[view][t].tab}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {wide && (
          <Tooltip label="Hide mission panel" side="bottom">
            <Button
              id={open ? DOCK_CONTROL_ID : undefined}
              variant="ghost"
              size="icon"
              aria-label="Hide mission panel"
              aria-expanded
              aria-controls="dock"
              className="-mr-2"
              onClick={() => {
                setDockOpen(view, false)
                focusDockControl()
              }}
            >
              <PanelLeftClose />
            </Button>
          </Tooltip>
        )}
      </div>
      {view !== 'control' && pagesShown && <PlacementNotice className="mt-4" />}
      <div id="dock-pages" key={view} className="dock-pages anim-fade">
        {TABS.map((t) => {
          const shown = pagesShown && tab === t
          return (
            <Tabs.Content
              key={t}
              value={t}
              forceMount
              aria-labelledby={undefined}
              aria-label={PAGES[view][t].label}
              tabIndex={-1}
              data-page={t}
              className={cn('dock-page', !shown && 'dock-page-away')}
              style={{ visibility: shown ? 'inherit' : 'hidden' }}
            >
              {PAGES[view][t].node}
            </Tabs.Content>
          )
        })}
      </div>
    </Tabs.Root>
  )
}
