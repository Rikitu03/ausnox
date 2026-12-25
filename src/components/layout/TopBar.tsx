import { Eye, FlaskConical, ShieldAlert, SlidersHorizontal, type LucideIcon } from 'lucide-react'
import { useIsRoomy } from '@/hooks/useMediaQuery'
import { useLayoutEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverClose, Tooltip } from '@/components/ui/overlay'
import { dataMode } from '@/services'
import { useDataStore } from '@/stores/dataStore'
import { useUiStore, VIEWS } from '@/stores/uiStore'
import { Logo } from './primitives'

export { HelpDialog } from './HelpDialog'

export function TopBar() {
  const setView = useUiStore((s) => s.setView)
  const openSources = useUiStore((s) => s.openSources)
  const title = useDataStore((s) => s.manifest?.title)
  const roomy = useIsRoomy()
  return (
    <header className="app-header">
      <a href="#/control" onClick={() => setView('control')} className="flex shrink-0 items-center gap-2 rounded-ctl" aria-label="Ausnox, plan a walk">
        <Logo className="size-[22px] text-science" />
        {roomy && <span className="text-[17px] font-semibold tracking-[-0.01em]">Ausnox</span>}
      </a>
      <ViewNav />
      {roomy && (
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <span className="mr-2 hidden max-w-96 truncate text-[13px] text-fg-3 xl:inline">{title ?? 'Jezero Crater'}</span>
          {dataMode === 'mock' && (
            <Tooltip label="No NASA or USGS data is loaded in this build. See Sources" side="bottom">
              <Button variant="ghost" size="sm" className="hidden lg:inline-flex" onClick={() => openSources('overview')}>
                Demo data
              </Button>
            </Tooltip>
          )}
          <SimulatedMission />
          <HelpButton />
        </div>
      )}
    </header>
  )
}

/** View names with one selection pill that glides to the chosen view. */
function ViewNav() {
  const view = useUiStore((s) => s.view)
  const setView = useUiStore((s) => s.setView)
  const nav = useRef<HTMLElement>(null)
  const pill = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const place = () => {
      const on = nav.current?.querySelector<HTMLElement>('[aria-current]')
      if (!on || !pill.current) return
      pill.current.style.width = `${on.offsetWidth}px`
      pill.current.style.transform = `translateX(${on.offsetLeft}px)`
    }
    place()
    // Labels change width when the typeface arrives or the window does. The first placement never animates.
    const observer = new ResizeObserver(place)
    observer.observe(nav.current!)
    const ready = requestAnimationFrame(() => pill.current?.setAttribute('data-ready', ''))
    return () => {
      observer.disconnect()
      cancelAnimationFrame(ready)
    }
  }, [view])
  return (
    <nav ref={nav} aria-label="Views" className="view-nav">
      <span ref={pill} className="view-pill" aria-hidden />
      {VIEWS.map((v) => (
        <button key={v.id} type="button" aria-current={view === v.id ? 'page' : undefined} onClick={() => setView(v.id)}>
          {v.label}
        </button>
      ))}
    </nav>
  )
}

export function HelpButton() {
  return (
    <Button variant="ghost" size="sm" onClick={() => useUiStore.getState().setHelpOpen(true)}>
      Help
    </Button>
  )
}

/** What is real and what is assumed, in four lines. Deliberately not the Help dialog. */
const FACTS: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: FlaskConical, title: 'The mission is hypothetical', body: 'No astronaut, habitat or rover is tracked. Nothing here is live.' },
  dataMode === 'real'
    ? { icon: Eye, title: 'The terrain is real', body: 'Elevation and imagery are NASA and USGS orbital observations of Jezero crater.' }
    : { icon: Eye, title: 'The terrain is a demo stand-in', body: 'This build uses synthetic terrain. Real builds use NASA and USGS observations.' },
  { icon: SlidersHorizontal, title: 'Assumptions are simulated', body: 'Walking speed, science-stop times and EVA limits are illustrative, and you can change them.' },
  { icon: ShieldAlert, title: 'Feasible is not safe', body: 'A verdict holds only under the chosen assumptions. It is not a safety certification.' },
]

export function SimulatedMission() {
  const openSources = useUiStore((s) => s.openSources)
  return (
    <Popover
      label="About this simulated mission"
      trigger={
        <Button variant="ghost" size="sm" aria-label="Simulated mission: what is real and what is assumed" className="data-[state=open]:bg-surface">
          Simulated mission
        </Button>
      }
    >
      <div className="border-b border-line px-4 pt-4 pb-3">
        <p className="text-[15px] font-medium">Simulated mission</p>
        <p className="mt-0.5 text-[13px] text-fg-2">What is real in Ausnox, and what is assumed</p>
      </div>
      <ul className="space-y-3.5 px-4 py-4">
        {FACTS.map(({ icon: Icon, title, body }) => (
          <li key={title} className="flex gap-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-[7px] bg-raised text-fg-2" aria-hidden>
              <Icon className="size-3.5" />
            </span>
            <div className="min-w-0">
              <p className="text-[13px] leading-5 font-medium">{title}</p>
              <p className="text-[13px] leading-5 text-fg-2">{body}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
        <PopoverClose asChild>
          <button
            type="button"
            onClick={() => openSources('methodology')}
            className="tap inline-flex items-center gap-1.5 rounded-ctl text-[13px] font-medium text-fg transition-colors duration-150 hover:text-accent"
          >
            How the science works
          </button>
        </PopoverClose>
        <PopoverClose asChild>
          <button type="button" onClick={() => openSources('limitations')} className="tap rounded-ctl text-[13px] text-fg-2 hover:text-fg">
            Limitations
          </button>
        </PopoverClose>
      </div>
    </Popover>
  )
}
