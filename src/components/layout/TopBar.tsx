import { Eye, FlaskConical, ShieldAlert, SlidersHorizontal } from 'lucide-react'
import { useIsRoomy } from '@/hooks/useMediaQuery'
import { useLayoutEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverClose, Tooltip } from '@/components/ui/overlay'
import { dataMode } from '@/services'
import { useUiStore, VIEWS } from '@/stores/uiStore'
import { Logo, Points, type Point } from './primitives'
import { ThemeSwitch } from './ThemeSwitch'

export { HelpDialog } from './HelpDialog'

export function TopBar() {
  const setView = useUiStore((s) => s.setView)
  const openSources = useUiStore((s) => s.openSources)
  const roomy = useIsRoomy()
  return (
    <header className="app-header">
      <a href="#/control" onClick={() => setView('control')} className="app-mark flex shrink-0 items-center gap-2 rounded-ctl" aria-label="Ausnox, plan a walk">
        <Logo className="size-[22px] text-science" />
        {roomy && <span className="text-[17px] font-semibold tracking-[-0.01em]">Ausnox</span>}
      </a>
      <ViewNav />
      {roomy && (
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <span className="mr-2 hidden text-[13px] text-fg-3 xl:inline">Jezero Crater, Mars</span>
          {dataMode === 'mock' && (
            <Tooltip label="This version uses invented ground. See Sources" side="bottom">
              <Button variant="ghost" size="sm" className="hidden lg:inline-flex" onClick={() => openSources('overview')}>
                Demo data
              </Button>
            </Tooltip>
          )}
          <SimulatedMission />
          <HelpButton />
        </div>
      )}
      <ThemeSwitch />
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

/** What is real and what is not, in four lines. Deliberately not the Help dialog. */
const FACTS: Point[] = [
  dataMode === 'real'
    ? { icon: Eye, lead: 'The ground is real', text: 'NASA and USGS measured it from orbit.' }
    : { icon: Eye, lead: 'The ground is a stand-in', text: 'This version uses invented terrain.' },
  { icon: FlaskConical, lead: 'The mission is made up', text: 'No one is on Mars. Nothing here is live.' },
  { icon: SlidersHorizontal, lead: 'The limits are examples', text: 'You can change them all in Setup.' },
  { icon: ShieldAlert, lead: '“Feasible” does not mean safe', text: 'It means the plan fits your limits.' },
]

export function SimulatedMission() {
  const openSources = useUiStore((s) => s.openSources)
  return (
    <Popover
      label="What is real, and what is not"
      trigger={
        <Button variant="ghost" size="sm" className="data-[state=open]:bg-surface">
          What is real?
        </Button>
      }
    >
      <div className="border-b border-line px-4 pt-4 pb-3">
        <p className="text-[15px] font-medium">What is real, and what is not</p>
      </div>
      <Points items={FACTS} className="px-4 py-4" />
      <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
        <PopoverClose asChild>
          <button
            type="button"
            onClick={() => openSources('methodology')}
            className="tap inline-flex items-center gap-1.5 rounded-ctl text-[13px] font-medium text-fg transition-colors duration-150 hover:text-accent"
          >
            How it works
          </button>
        </PopoverClose>
        <PopoverClose asChild>
          <button type="button" onClick={() => openSources('limitations')} className="tap rounded-ctl text-[13px] text-fg-2 hover:text-fg">
            Limits
          </button>
        </PopoverClose>
      </div>
    </Popover>
  )
}
