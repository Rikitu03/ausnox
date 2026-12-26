import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { services } from '@/services'
import { useDataStore } from '@/stores/dataStore'
import { useMissionStore } from '@/stores/missionStore'
import { useSimStore } from '@/stores/simStore'
import { DEFAULT_DOCK, useUiStore } from '@/stores/uiStore'
import { App } from '../App'

// Leaflet needs real layout. The map has its own manual checks; here it is a stand-in.
vi.mock('@/components/map/MarsMap', () => ({ MarsMap: () => <div data-testid="map" /> }))

beforeEach(() => {
  // Wide layout: the panel is docked beside the map.
  window.matchMedia = ((query: string) => ({
    matches: query.includes('min-width'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
  services.demo!.set('nominal')
  useMissionStore.getState().reset()
  useSimStore.setState({ simS: 0, playing: false, endS: 0 })
  useDataStore.setState({ boot: 'loading' })
  useUiStore.setState({ view: 'control', placement: null, placementIssue: null, coordinateEntry: null, provenanceId: null, helpOpen: false, focusMode: false, detent: 'half', dock: structuredClone(DEFAULT_DOCK) })
})

const verdict = () => screen.findByRole('status', { name: 'Mission verdict' }, { timeout: 4000 })
const ready = async () => expect(await verdict()).toHaveTextContent('Feasible under selected assumptions')
const openTab = (name: string) => userEvent.click(screen.getByRole('tab', { name }))

describe('App', () => {
  it('opens the sample mission with a feasibility verdict and clear demo labelling', async () => {
    render(<App />)
    expect(screen.getByText('Loading the map')).toBeInTheDocument()
    await ready()
    expect(screen.getAllByText('SIMULATED').length).toBeGreaterThan(0)
    expect(screen.getByText(/Demonstration result/)).toBeInTheDocument()
    await userEvent.click(screen.getByText('The science behind this', { exact: true }))
    expect(screen.getByText(/Demonstration response/)).toBeInTheDocument()
    expect(screen.getByText(/Not for operational navigation/)).toBeInTheDocument()
    await openTab('Setup')
    expect(screen.getByRole('tabpanel', { name: 'Mission planner' })).toBeInTheDocument()
  })

  it('switches between views', async () => {
    const user = userEvent.setup()
    render(<App />)
    await ready()
    const nav = screen.getByRole('navigation', { name: 'Views' })
    await user.click(within(nav).getByRole('button', { name: 'Summary' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Demo Marswalk 01' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'What this assumes' })).toBeInTheDocument()

    await user.click(within(nav).getByRole('button', { name: 'Sources' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Where the data comes from' })).toBeInTheDocument()
    expect(screen.getByText('Running on demonstration data')).toBeInTheDocument()

    await user.click(within(nav).getByRole('button', { name: 'Terrain' }))
    expect(screen.getByRole('tabpanel', { name: 'Layers and science' })).toBeInTheDocument()
    await user.click(screen.getByText('Where the pictures come from', { exact: true }))
    expect(screen.getAllByText(/Unavailable\. Needs the real map adapter/).length).toBe(3)

    await user.click(within(nav).getByRole('button', { name: 'Simulate' }))
    expect(screen.getByRole('tabpanel', { name: 'Mission simulation' })).toBeInTheDocument()
  })

  it('makes the mission infeasible when science time grows, and explains why', async () => {
    const user = userEvent.setup()
    render(<App />)
    await ready()
    await openTab('Setup')
    const field = screen.getByRole('spinbutton', { name: 'Activity duration' })
    await user.clear(field)
    await user.type(field, '240')
    // Setup stays open while editing and reports the new verdict in its footer.
    const setup = screen.getByRole('tabpanel', { name: 'Mission planner' })
    expect(await within(setup).findByText('Infeasible under selected assumptions')).toBeInTheDocument()
    await openTab('Result')
    expect(await verdict()).toHaveTextContent('Infeasible under selected assumptions')
    expect(screen.getByText('Not enough time to return')).toBeInTheDocument()
  })

  it('puts a refused location in Setup with all three choices, and changes nothing until one is made', async () => {
    const user = userEvent.setup()
    render(<App />)
    await ready()
    const before = useMissionStore.getState().config
    act(() => {
      useUiStore.getState().attemptPlace('destination', { x: 1500, y: 2080 }, { label: 'Far ridge', waypointId: null, durationMin: 20 })
    })
    const setup = within(screen.getByRole('tabpanel', { name: 'Mission planner' }))
    expect(setup.getByText(/Far ridge cannot be the destination/)).toBeInTheDocument()
    expect(setup.getByRole('button', { name: 'Pick another spot' })).toBeInTheDocument()
    expect(setup.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
    expect(useMissionStore.getState().config).toBe(before)
    await user.click(setup.getByRole('button', { name: /^Use nearest usable spot, \d+ m away/ }))
    expect(useMissionStore.getState().config.destination?.label).toBe('Far ridge (nearest usable spot)')
    expect(setup.queryByText(/Far ridge cannot be/)).toBeNull()
  })

  it('shows a refused waypoint where it was chosen, outside Plan too', async () => {
    render(<App />)
    await ready()
    act(() => useUiStore.getState().setView('terrain'))
    act(() => void useUiStore.getState().attemptPlace('destination', { x: 1500, y: 2080 }))
    expect(screen.getByRole('tabpanel', { name: 'Layers and science' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Use nearest usable spot/ })).toBeVisible()
    // Still waiting after a change of view: a decision is never dropped in passing.
    act(() => useUiStore.getState().setView('control'))
    expect(screen.getByRole('button', { name: /^Use nearest usable spot/ })).toBeVisible()
  })

  it('keeps a long mission name whole', async () => {
    const user = userEvent.setup()
    render(<App />)
    await ready()
    await openTab('Setup')
    const long = 'Jezero western delta front reconnaissance walk 2'
    expect(long).toHaveLength(48)
    const name = screen.getByRole('textbox', { name: 'Mission name' })
    await user.clear(name)
    await user.type(name, long)
    expect(name).toHaveValue(long)
    // The sizer behind the field holds the same text, so the field grows by whole lines.
    expect(name.nextElementSibling).toHaveTextContent(long)
  })

  it('rejects an out-of-range value with a message and keeps the last valid one', async () => {
    const user = userEvent.setup()
    render(<App />)
    await ready()
    await openTab('Setup')
    const field = screen.getByRole('spinbutton', { name: 'Activity duration' })
    await user.clear(field)
    await user.type(field, '-5')
    expect(screen.getByRole('alert')).toHaveTextContent('Must be 0 to 240 min')
    expect(useMissionStore.getState().config.destination?.durationMin).toBe(30)
  })

  it('places the habitat from typed coordinates, with an explicit snap for unsupported cells', async () => {
    const user = userEvent.setup()
    render(<App />)
    await ready()
    await openTab('Setup')
    await user.click(screen.getByRole('button', { name: 'Habitat coordinates' }))
    await user.click(screen.getByRole('button', { name: 'Enter coordinates' }))
    const dialog = await screen.findByRole('dialog', { name: 'Enter habitat coordinates' })
    await user.type(within(dialog).getByLabelText('x, metres east'), '1500')
    await user.type(within(dialog).getByLabelText('y, metres north'), '2080')
    await user.click(within(dialog).getByRole('button', { name: 'Place habitat' }))

    expect(await within(dialog).findByText('That location cannot be used')).toBeInTheDocument()
    expect(useMissionStore.getState().config.habitat?.position).toEqual({ x: 700, y: 1500 })

    await user.click(within(dialog).getByRole('button', { name: /Use nearest usable spot/ }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    const placed = useMissionStore.getState().config.habitat!.position
    expect(placed).not.toEqual({ x: 700, y: 1500 })
    expect(services.terrain.sample(placed).validity).toBe('valid')
  })

  it('shows empty states after reset and validation when calculating too early', async () => {
    const user = userEvent.setup()
    render(<App />)
    await ready()
    await openTab('Setup')
    await user.click(screen.getByRole('button', { name: /Reset/ }))
    expect(screen.getByText('No mission calculated')).toBeInTheDocument()
    expect(screen.getByText('No habitat yet')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Calculate mission' }))
    expect(await screen.findByText('Before you can calculate')).toBeInTheDocument()
    expect(screen.getByText('Set a habitat location')).toBeInTheDocument()
  })

  it('steps and resets the simulated clock', async () => {
    const user = userEvent.setup()
    render(<App />)
    await ready()
    await user.click(within(screen.getByRole('navigation', { name: 'Views' })).getByRole('button', { name: 'Simulate' }))
    await user.click(screen.getByRole('button', { name: 'Step forward 5 minutes' }))
    expect(useSimStore.getState().simS).toBe(300)
    expect(screen.getByText('Walk to Sampling stop A')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reset simulation' }))
    expect(useSimStore.getState().simS).toBe(0)
    expect(screen.getByText('Ready at habitat')).toBeInTheDocument()
  })

  it('opens the source drawer from a provenance label', async () => {
    const user = userEvent.setup()
    render(<App />)
    await ready()
    await openTab('Setup')
    await user.click(screen.getByText('How routes are chosen', { exact: true }))
    await user.click(screen.getAllByRole('button', { name: /Show source: Route geometry/ })[0]!)
    const drawer = await screen.findByRole('dialog', { name: 'Route geometry and terrain metrics' })
    expect(within(drawer).getByText(/not pathfinding results/)).toBeInTheDocument()
  })

  it('reads the summary from the margin through the day to the assumptions', async () => {
    render(<App />)
    await ready()
    await userEvent.click(screen.getByRole('button', { name: 'Summary' }))
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Verdict',
      'Your day on Mars',
      'Ups and downs',
      'There and back',
      'Places on the way',
      'Two ways to walk it',
      'Where the time goes',
      'What this assumes',
      'How to read this',
    ])
    expect(within(screen.getByRole('region', { name: 'Verdict' })).getByText(/^\+\d/)).toBeInTheDocument()
  })

  it('reveals scientific context on demand while keeping the verdict in the summary', async () => {
    const user = userEvent.setup()
    render(<App />)
    await ready()
    const status = screen.getByRole('tabpanel', { name: 'Mission status' })
    const disclosure = within(status).getByText('The science behind this', { exact: true }).closest('details')!
    expect(disclosure.open).toBe(false)
    await user.click(within(status).getByText('The science behind this', { exact: true }))
    expect(disclosure.open).toBe(true)
    expect(within(disclosure).getByText(/without terrain shadows/)).toBeVisible()
    expect(within(status).getByText('Feasible under selected assumptions')).toBeVisible()
    expect(within(status).getByRole('button', { name: 'Simulate' })).toBeEnabled()
  })

  it('selects a science target and keeps full citations behind its details', async () => {
    const user = userEvent.setup()
    render(<App />)
    await ready()
    await user.click(within(screen.getByRole('navigation', { name: 'Views' })).getByRole('button', { name: 'Terrain' }))
    const layers = screen.getByRole('tabpanel', { name: 'Layers and science' })
    await user.click(within(layers).getAllByRole('button', { name: /View place/ })[0]!)
    expect(within(layers).getByRole('button', { name: 'Set destination' })).toBeVisible()
    const disclosure = within(layers).getByText('More about this place', { exact: true }).closest('details')!
    expect(disclosure.open).toBe(false)
    await user.click(within(layers).getByText('More about this place', { exact: true }))
    expect(disclosure.open).toBe(true)
    expect(within(disclosure).getByRole('button', { name: /Show source/ })).toBeVisible()
  })

  it('leaves Terrain while a place is open, in browsers where scrolling returns a promise', async () => {
    const user = userEvent.setup()
    const original = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = (() => Promise.resolve()) as unknown as typeof original
    try {
      render(<App />)
      await ready()
      const nav = within(screen.getByRole('navigation', { name: 'Views' }))
      await user.click(nav.getByRole('button', { name: 'Terrain' }))
      await user.click(screen.getAllByRole('button', { name: /View place/ })[0]!)
      await user.click(nav.getByRole('button', { name: 'Simulate' }))
      expect(screen.getByRole('tabpanel', { name: 'Mission simulation' })).toBeInTheDocument()
    } finally {
      Element.prototype.scrollIntoView = original
    }
  })

  it('opens Surface when a map cell is selected in Terrain, but not while a target is being read', async () => {
    const user = userEvent.setup()
    render(<App />)
    await ready()
    await user.click(within(screen.getByRole('navigation', { name: 'Views' })).getByRole('button', { name: 'Terrain' }))
    const layers = screen.getByRole('tabpanel', { name: 'Layers and science' })
    await user.click(within(layers).getAllByRole('button', { name: /View place/ })[0]!)
    await user.click(within(layers).getByRole('button', { name: 'Show on map' }))
    expect(useUiStore.getState().inspected).not.toBeNull()
    expect(screen.getByRole('tab', { name: 'Layers' })).toHaveAttribute('aria-selected', 'true')

    act(() => useUiStore.getState().inspect(useMissionStore.getState().config.habitat!.position))
    expect(screen.getByRole('tab', { name: 'Surface' })).toHaveAttribute('aria-selected', 'true')
    expect(within(screen.getByRole('tabpanel', { name: 'Terrain' })).getByText('Height')).toBeVisible()

    // A panel someone put away stays away. The map itself shows the cell.
    act(() => useUiStore.getState().setDockOpen('terrain', false))
    act(() => useUiStore.getState().inspect(useMissionStore.getState().config.destination!.position))
    expect(useUiStore.getState().dock.terrain.open).toBe(false)
  })

  it('jumps the clock to a chosen event and marks where the walk is', async () => {
    const user = userEvent.setup()
    render(<App />)
    await ready()
    await user.click(within(screen.getByRole('navigation', { name: 'Views' })).getByRole('button', { name: 'Simulate' }))
    await openTab('Timeline')
    const timeline = screen.getByRole('tabpanel', { name: 'Mission timeline' })
    const current = () => within(timeline).getAllByRole('button').filter((b) => b.getAttribute('aria-current') === 'step')
    expect(current()).toHaveLength(1)
    await user.click(within(timeline).getByRole('button', { name: /Back at habitat/ }))
    const assessment = useMissionStore.getState().assessments[useMissionStore.getState().config.routeMode]!
    const back = assessment.status === 'ok' ? assessment.assessment.events.find((e) => e.label === 'Back at habitat') : undefined
    expect(useSimStore.getState().simS).toBe(back!.atS)
    expect(current()[0]).toHaveTextContent('Back at habitat')
  })

  it('leads from an empty simulation back to Setup', async () => {
    const user = userEvent.setup()
    render(<App />)
    await ready()
    act(() => useMissionStore.getState().reset())
    await user.click(within(screen.getByRole('navigation', { name: 'Views' })).getByRole('button', { name: 'Simulate' }))
    await user.click(within(screen.getByRole('tabpanel', { name: 'Mission simulation' })).getByRole('button', { name: 'Open Setup' }))
    expect(screen.getByRole('tab', { name: 'Setup' })).toHaveAttribute('aria-selected', 'true')
  })

  it('reports indeterminate when the solar model is unavailable', async () => {
    services.demo!.set('solar-unavailable')
    render(<App />)
    expect((await screen.findAllByText('Indeterminate', undefined, { timeout: 4000 })).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Daylight unknown').length).toBeGreaterThan(0)
    expect(screen.queryByText('Feasible under selected assumptions')).not.toBeInTheDocument()
  })

  it('shows no margin, and says a constraint is exceeded, when no route exists', async () => {
    render(<App />)
    await ready()
    const panel = screen.getByRole('tabpanel', { name: 'Mission status' })
    const margin = () => within(panel).getByRole('heading', { name: 'Time to spare' }).closest('div')!.nextElementSibling!
    const first = margin().textContent
    // The figure has to move once first: that is what used to bring the old value back.
    act(() => useMissionStore.getState().setAssumption('reserveMin', 60))
    await waitFor(() => expect(margin().textContent).not.toBe(first), { timeout: 4000 })
    const noRoute = { status: 'error', code: 'NO_ROUTE', detail: 'No legal path connects the points' }
    const routing = vi.spyOn(services.routing, 'computeRoundTrip').mockImplementation(async (request) => ({ ...noRoute, requestId: request.requestId }) as never)
    act(() => useMissionStore.getState().setAssumption('maxSlopeDeg', 14))
    await waitFor(async () => expect(await verdict()).toHaveTextContent('Infeasible under selected assumptions'), { timeout: 4000 })
    routing.mockRestore()
    expect(margin()).not.toHaveTextContent(/\d/)
    expect(panel).toHaveTextContent('One of your limits is broken')
    expect(panel).not.toHaveTextContent('Something is missing')
  })

  it('blocks planning and says so when terrain is unavailable', async () => {
    services.demo!.set('terrain-missing')
    render(<App />)
    expect((await screen.findAllByText('Ground data did not load', undefined, { timeout: 4000 })).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: /Place on map/ }).length).toBeGreaterThan(0)
    for (const b of screen.getAllByRole('button', { name: /Place on map/ })) expect(b).toBeDisabled()
    expect(screen.queryByText('Feasible under selected assumptions')).not.toBeInTheDocument()
  })
})
