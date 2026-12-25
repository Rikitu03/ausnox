import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '@/app/App'
import { services } from '@/services'
import { useDataStore } from '@/stores/dataStore'
import { useMissionStore } from '@/stores/missionStore'
import { useSimStore } from '@/stores/simStore'
import { DEFAULT_DOCK, useUiStore } from '@/stores/uiStore'

// Leaflet needs real layout; its resize behaviour is checked in the browser. Here it is a stand-in.
vi.mock('@/components/map/MarsMap', () => ({ MarsMap: () => <div data-testid="map" /> }))

/** Sets the viewport width the workspace sees. */
function viewport(width: number) {
  window.matchMedia = ((query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query)
    return { matches: min ? width >= Number(min[1]) : false, media: query, addEventListener: () => {}, removeEventListener: () => {} }
  }) as unknown as typeof window.matchMedia
}

beforeEach(() => {
  window.localStorage.clear()
  viewport(1440)
  services.demo!.set('nominal')
  useMissionStore.getState().reset()
  useSimStore.setState({ simS: 0, playing: false, endS: 0 })
  useDataStore.setState({ boot: 'loading' })
  useUiStore.setState({
    view: 'control',
    mapMode: '2d',
    placement: null,
    placementIssue: null,
    coordinateEntry: null,
    provenanceId: null,
    helpOpen: false,
    detent: 'half',
    focusMode: false,
    dock: structuredClone(DEFAULT_DOCK),
  })
})

const ready = () => screen.findByRole('status', { name: 'Mission verdict' }, { timeout: 4000 })
const planner = () => screen.queryByRole('tabpanel', { name: 'Mission planner' })
const status = () => screen.queryByRole('tabpanel', { name: 'Mission status' })
const tab = (name: string) => screen.getByRole('tab', { name })
const nav = (name: string) => within(screen.getByRole('navigation', { name: 'Views' })).getByRole('button', { name })

describe('wide workspace', () => {
  it('shows one panel at a time and switches with a tab, from the keyboard too', async () => {
    const user = userEvent.setup()
    render(<App />)
    await ready()
    expect(status()).toBeInTheDocument()
    expect(planner()).toBeNull()
    await user.click(tab('Setup'))
    expect(planner()).toBeInTheDocument()
    expect(status()).toBeNull()
    await user.keyboard('{ArrowRight}')
    expect(status()).toBeInTheDocument()
  })

  it('takes the page that is leaving out of the focus order at once', async () => {
    const user = userEvent.setup()
    render(<App />)
    await ready()
    await user.click(tab('Setup'))
    expect(document.querySelector('[data-page="first"]')).not.toHaveAttribute('inert')
    expect(document.querySelector('[data-page="second"]')).toHaveAttribute('inert')
  })

  it('hides the panel, moves focus to the control that brings it back, and returns it', async () => {
    const user = userEvent.setup()
    render(<App />)
    await ready()
    const hide = screen.getByRole('button', { name: 'Hide mission panel' })
    expect(hide).toHaveAttribute('aria-controls', 'dock')
    await user.click(hide)
    expect(status()).toBeNull()
    expect(screen.queryAllByRole('tab')).toEqual([])
    await waitFor(() => expect(screen.getByRole('button', { name: 'Show mission panel' })).toHaveFocus())
    await user.click(screen.getByRole('button', { name: 'Show mission panel' }))
    expect(status()).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Hide mission panel' })).toHaveFocus())
  })

  it('remembers the layout per view and across reloads', async () => {
    const user = userEvent.setup()
    render(<App />)
    await ready()
    await user.click(screen.getByRole('button', { name: 'Hide mission panel' }))
    await user.click(nav('Terrain'))
    expect(screen.getByRole('tabpanel', { name: 'Layers and science' })).toBeInTheDocument()
    await user.click(tab('Surface'))
    expect(screen.getByRole('tabpanel', { name: 'Terrain' })).toBeInTheDocument()
    await user.click(nav('Plan'))
    expect(screen.getByRole('button', { name: 'Show mission panel' })).toBeInTheDocument()
    const saved = JSON.parse(window.localStorage.getItem('ausnox.dock.v2')!)
    expect(saved.control.open).toBe(false)
    expect(saved.terrain).toEqual({ open: true, tab: 'second' })
  })

  it('focus map hides the panel and Escape restores the exact layout, without touching the mission', async () => {
    const user = userEvent.setup()
    render(<App />)
    await ready()
    const mission = useMissionStore.getState()
    const sim = useSimStore.getState()
    const before = useUiStore.getState().dock

    const focus = screen.getByRole('button', { name: 'Focus map' })
    expect(focus).toHaveAttribute('aria-pressed', 'false')
    await user.click(focus)
    expect(status()).toBeNull()
    expect(screen.queryByRole('button', { name: /mission panel/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Exit focus map' })).toHaveAttribute('aria-pressed', 'true')
    // Provenance and the disclaimer stay reachable while focused.
    expect(screen.getByRole('button', { name: 'Legend' })).toBeInTheDocument()
    expect(screen.getByText(/Not for operational navigation/)).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(useUiStore.getState().focusMode).toBe(false)
    expect(status()).toBeInTheDocument()
    expect(useUiStore.getState().dock).toBe(before)
    expect(useMissionStore.getState()).toBe(mission)
    expect(useSimStore.getState()).toBe(sim)
  })

  it('leaves Escape to an open dialog before exiting focus map', async () => {
    const user = userEvent.setup()
    render(<App />)
    await ready()
    await user.click(screen.getByRole('button', { name: 'Focus map' }))
    useUiStore.getState().setHelpOpen(true)
    await screen.findByRole('dialog', { name: 'Help' })
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(useUiStore.getState().focusMode).toBe(true)
    await user.keyboard('{Escape}')
    expect(useUiStore.getState().focusMode).toBe(false)
  })

  it('keeps panel state and mission results through 2D and 3D switches', async () => {
    const user = userEvent.setup()
    render(<App />)
    await ready()
    await user.click(tab('Setup'))
    const mission = useMissionStore.getState()
    await user.click(screen.getByRole('button', { name: '3D terrain view' }))
    expect(planner()).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '3D terrain view' }))
    expect(useUiStore.getState().mapMode).toBe('2d')
    expect(planner()).toBeInTheDocument()
    const after = useMissionStore.getState()
    expect(after.config).toBe(mission.config)
    expect(after.routes).toBe(mission.routes)
    expect(after.assessments).toBe(mission.assessments)
  })
})

describe('narrow workspace', () => {
  it('opens as a sheet that grows, shrinks and gives way to Escape', async () => {
    viewport(768)
    const user = userEvent.setup()
    render(<App />)
    await ready()
    expect(screen.queryByRole('button', { name: 'Hide mission panel' })).toBeNull()
    const handle = screen.getByRole('button', { name: 'Expand mission panel' })
    expect(handle).toHaveAttribute('aria-expanded', 'true')
    await user.click(handle)
    expect(useUiStore.getState().detent).toBe('full')
    expect(screen.getByRole('button', { name: 'Collapse mission panel' })).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(useUiStore.getState().detent).toBe('peek')
    expect(status()).toBeNull()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Expand mission panel' })).toHaveFocus())
    // The tabs stay in reach at the bottom and open the sheet again, even the one already selected.
    await user.click(tab('Result'))
    expect(useUiStore.getState().detent).toBe('half')
    expect(status()).toBeInTheDocument()
  })

  it('keeps what was typed after the sheet closes', async () => {
    viewport(390)
    const user = userEvent.setup()
    render(<App />)
    await ready()
    await user.click(tab('Setup'))
    const name = within(planner()!).getByRole('textbox', { name: 'Mission name' })
    await user.clear(name)
    await user.type(name, 'Delta walk')
    await user.keyboard('{Escape}')
    expect(planner()).toBeNull()
    await user.click(tab('Setup'))
    expect(within(planner()!).getByRole('textbox', { name: 'Mission name' })).toHaveValue('Delta walk')
  })
})
