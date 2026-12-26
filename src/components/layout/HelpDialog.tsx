import {
  BookOpen,
  ChartNoAxesColumn,
  Database,
  Info,
  Play,
  ShieldAlert,
  type LucideIcon,
} from 'lucide-react'
import { Tabs } from 'radix-ui'
import type { ReactNode } from 'react'
import { KIND_META, KindBadge, STATUS_META, StatusPill, type BadgeKind } from '@/components/provenance/Provenance'
import { Button } from '@/components/ui/button'
import { Collapsible } from '@/components/ui/controls'
import { Dialog } from '@/components/ui/overlay'
import { dataMode } from '@/services'
import { MISSION_DISCLAIMER } from '@ausnox/scientific-engine'
import { useUiStore } from '@/stores/uiStore'
import { cn } from '@/utils/cn'
import { Details, FEASIBILITY, Points } from './primitives'

const TABS: { id: string; label: string; short: string; icon: LucideIcon }[] = [
  { id: 'start', label: 'Getting started', short: 'Start', icon: Play },
  { id: 'results', label: 'Understanding results', short: 'Results', icon: ChartNoAxesColumn },
  { id: 'data', label: 'Data and science', short: 'Data', icon: Database },
  { id: 'about', label: 'About Ausnox', short: 'About', icon: Info },
]

const STEPS: { title: string; body: string }[] = [
  { title: 'Place a habitat', body: 'Tap the map. This is where the walk starts and ends.' },
  { title: 'Choose a destination', body: 'Pick a listed place or tap the map. Add stops if you like.' },
  { title: 'Press Calculate', body: 'See if you would be back in time.' },
  { title: 'Change something', body: 'Try another start time, speed or route.' },
  { title: 'Watch the walk', body: 'Press play and follow the astronaut through the day.' },
]

function Heading({ children, sub }: { children: ReactNode; sub?: string }) {
  return (
    <div className="mb-4">
      <h3 className="text-base leading-6 font-semibold">{children}</h3>
      {sub && <p className="mt-0.5 text-[13px] text-fg-2">{sub}</p>}
    </div>
  )
}

/** A short term-and-meaning row: the scannable unit of the help panels. */
function Term({ term, children }: { term: ReactNode; children: ReactNode }) {
  return (
    <div className="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[140px_1fr] sm:gap-4">
      <dt className="text-[13px] font-medium">{term}</dt>
      <dd className="text-[13px] leading-5 text-fg-2">{children}</dd>
    </div>
  )
}

export function HelpDialog() {
  const open = useUiStore((s) => s.helpOpen)
  const setOpen = useUiStore((s) => s.setHelpOpen)
  const openSources = useUiStore((s) => s.openSources)
  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      title="Help"
      description="Plan a walk and read its result"
      bare
      className="h-[min(620px,calc(100dvh-32px))] max-w-[760px]"
    >
      <Tabs.Root defaultValue="start" orientation="vertical" className="flex min-h-0 flex-1 flex-col md:flex-row">
        <Tabs.List
          aria-label="Help topics"
          className="grid shrink-0 grid-cols-4 gap-1 border-b border-line px-3 py-2 md:flex md:w-[208px] md:flex-col md:border-r md:border-b-0 md:px-2.5 md:py-3"
        >
          {TABS.map(({ id, label, short, icon: Icon }) => (
            <Tabs.Trigger
              key={id}
              value={id}
              className={cn(
                'tap flex h-9 shrink-0 items-center justify-center gap-1.5 md:justify-start md:gap-2.5 rounded-ctl px-2.5 text-left text-[13px] whitespace-nowrap text-fg-2 transition-colors duration-150 hover:bg-raised hover:text-fg',
                'data-[state=active]:bg-hover data-[state=active]:text-fg',
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              <span className="md:hidden" aria-hidden>
                {short}
              </span>
              <span className="sr-only md:not-sr-only">{label}</span>
            </Tabs.Trigger>
          ))}
        </Tabs.List>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {/* ---------------------------------------------------------- getting started */}
          <Tabs.Content value="start" className="px-5 py-5 outline-none">
            <Heading sub="Five steps">Planning a Marswalk</Heading>
            <ol className="space-y-1">
              {STEPS.map(({ title, body }, i) => (
                <li key={title} className="flex gap-3 py-2">
                  <span className="num w-5 shrink-0 text-[22px] leading-7 font-light text-fg-2">{i + 1}</span>
                  <div className="min-w-0">
                    <p className="text-sm leading-6 font-semibold">{title}</p>
                    <p className="text-[13px] leading-5 text-fg-2">{body}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-[13px] text-fg-2">
              New here? Press <span className="text-fg">Sample</span> in Plan, on the Setup tab, for a ready-made walk.
            </p>
            <div className="mt-5 border-t border-line pt-4">
              <Collapsible title="Keyboard" hint="Everything works without a mouse">
                <dl className="divide-y divide-line">
                  <Term term="Tab">Reaches every control</Term>
                  <Term term="Arrow keys">Move the map</Term>
                  <Term term="+ and −">Zoom the map</Term>
                  <Term term="Escape">Cancels or closes</Term>
                  <Term term="Enter coordinates">Places a spot by typing</Term>
                </dl>
              </Collapsible>
            </div>
          </Tabs.Content>

          {/* ---------------------------------------------------------- results */}
          <Tabs.Content value="results" className="space-y-7 px-5 py-5 outline-none">
            <section>
              <Heading>Two ways to walk it</Heading>
              <dl className="divide-y divide-line">
                <Term term="Shortest walk">The fewest metres</Term>
                <Term term="Gentler slopes">A longer way on easier ground</Term>
                <Term term="Way back">May differ from the way out</Term>
              </dl>
            </section>
            <section>
              <Heading sub="What is left after walking, science stops and your reserve">Time to spare</Heading>
              <dl className="divide-y divide-line">
                <Term term="Plus">You are back before sunset or your time limit</Term>
                <Term term="Minus">You would be late</Term>
              </dl>
            </section>
            <section>
              <Heading sub="Always based on the limits you chose">Results</Heading>
              <ul className="space-y-2.5">
                {(['feasible', 'infeasible', 'indeterminate'] as const).map((f) => {
                  const { icon: Icon, color, short } = FEASIBILITY[f]
                  return (
                    <li key={f} className="flex gap-3 text-[13px]">
                      <Icon className={cn('mt-0.5 size-4 shrink-0', color)} aria-hidden />
                      <p className="leading-5 text-fg-2">
                        <span className="font-medium text-fg">{short}</span>:{' '}
                        {f === 'feasible'
                          ? 'the plan fits your limits. That does not make it safe'
                          : f === 'infeasible'
                            ? 'it breaks one of your limits, such as being back by sunset'
                            : 'something is missing. Ausnox never guesses'}
                      </p>
                    </li>
                  )
                })}
              </ul>
            </section>
            <section>
              <Heading sub="Tap one anywhere to see where a value comes from">Labels</Heading>
              <ul className="grid gap-2 sm:grid-cols-2">
                {(Object.keys(KIND_META) as BadgeKind[]).map((k) => (
                  <li key={k} className="flex items-start gap-2.5 text-[13px] leading-5">
                    <KindBadge kind={k} className="mt-px shrink-0" />
                    <span className="text-fg-2">{KIND_META[k].meaning}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 mb-2 text-[13px] text-fg-2">In Sources, a dot shows if the data is used here</p>
              <ul className="flex flex-wrap gap-x-5 gap-y-2">
                {(['integrated', 'unavailable', 'planned'] as const).map((s) => (
                  <li key={s} title={STATUS_META[s].meaning}>
                    <StatusPill status={s} />
                  </li>
                ))}
              </ul>
            </section>
          </Tabs.Content>

          {/* ---------------------------------------------------------- data and science */}
          <Tabs.Content value="data" className="space-y-6 px-5 py-5 outline-none">
            <section>
              <Heading sub={dataMode === 'real' ? undefined : 'This version uses invented data'}>
                Where the numbers come from
              </Heading>
              {dataMode === 'real' ? (
                <>
                  <dl className="divide-y divide-line">
                    <Term term="Ground">Measured from orbit, every 2 metres</Term>
                    <Term term="Photos">Taken by NASA spacecraft around Mars</Term>
                    <Term term="Places">Where the Perseverance rover has been</Term>
                    <Term term="Daylight">Worked out with NASA’s Mars clock formulas</Term>
                    <Term term="Routes">Worked out on your own device</Term>
                  </dl>
                  <Details title="Technical details">
                    <p>Terrain: USGS HiRISE DTM of Jezero crater, 2 m grid (MRO). Checksum verified at load.</p>
                    <p>Imagery: NASA Mars Trek, MRO HiRISE and CTX, MGS MOLA.</p>
                    <p>Science targets: Perseverance (Mars 2020) rover positions.</p>
                    <p>Daylight: NASA GISS Mars24 equations.</p>
                    <p>Routing: A* over measured slope, in your browser.</p>
                  </Details>
                </>
              ) : (
                <dl className="divide-y divide-line">
                  <Term term="Ground">Invented</Term>
                  <Term term="Routes">Example lines</Term>
                  <Term term="Daylight">Fixed example times</Term>
                </dl>
              )}
            </section>
            {dataMode === 'real' && (
              <div className="flex gap-3 rounded-card bg-bad/8 p-3.5">
                <ShieldAlert className="mt-0.5 size-4 shrink-0 text-bad" aria-hidden />
                <div className="text-[13px] leading-5">
                  <p className="font-medium">Photos may sit about 3 m off</p>
                  <p className="mt-0.5 text-fg-2">
                    Routes follow the ground data, so they can look shifted on a photo.
                  </p>
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => openSources('datasets')}>
                <BookOpen />
                Browse data sources
              </Button>
              <Button variant="secondary" onClick={() => openSources('methodology')}>
                How it works
              </Button>
              <Button variant="ghost" onClick={() => openSources('limitations')}>
                Limits
              </Button>
            </div>
          </Tabs.Content>

          {/* ---------------------------------------------------------- about */}
          <Tabs.Content value="about" className="space-y-6 px-5 py-5 outline-none">
            <section>
              <Heading sub="Navigating the Red Planet from dawn to dusk">About Ausnox</Heading>
              <Points
                items={[
                  { lead: 'What it is', text: 'A way to try planning a walk on Mars.' },
                  { lead: 'Where', text: 'Jezero Crater, where the Perseverance rover landed.' },
                  { lead: 'What it shows', text: 'How hills, daylight and time limit a walk.' },
                  { lead: 'For learning only', text: 'Do not use it for navigation or safety decisions.' },
                  { lead: 'No one is tracked', text: 'Every mission here is made up.' },
                ]}
              />
            </section>
            <section>
              <Heading>Credits</Heading>
              <p className="text-[13px] leading-5 text-fg-2">
                Made for NASA Space Apps 2026. Not endorsed by NASA.
              </p>
              <Details title="Data credits and full notice">
                {dataMode === 'real' && <p>{MISSION_DISCLAIMER}</p>}
                {dataMode === 'real' &&
                  'Terrain: USGS HiRISE DTM mosaic for Mars 2020 TRN (Fergason et al. 2020, doi:10.5066/P9REJ9JN), NASA/JPL-Caltech/University of Arizona. Imagery via NASA/JPL Mars Trek. Rover positions: NASA/JPL-Caltech (MMGIS). '}
                Full dataset and software credits are on the Sources page.
              </Details>
              <Button variant="ghost" size="sm" className="mt-2 -ml-2.5" onClick={() => openSources('references')}>
                References and credits
              </Button>
            </section>
          </Tabs.Content>
        </div>
      </Tabs.Root>
    </Dialog>
  )
}
