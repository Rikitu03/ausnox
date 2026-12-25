import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { TooltipProvider } from '@/components/ui/overlay'
import { useDataStore } from '@/stores/dataStore'
import { useMissionStore } from '@/stores/missionStore'
import { useSimStore } from '@/stores/simStore'
import { Deck } from '../Deck'

const show = () => render(<TooltipProvider><Deck /></TooltipProvider>)

beforeEach(async () => {
  await useDataStore.getState().init()
  useMissionStore.getState().reset()
  useSimStore.setState({ simS: 0, playing: false, endS: 0 })
})

describe('Deck', () => {
  it('says the daylight window is unknown instead of drawing a sky', () => {
    show()
    expect(screen.getAllByText('Daylight window unknown').length).toBeGreaterThan(0)
    expect(document.querySelector('[data-sky]')).toBeNull()
    expect(screen.getByRole('button', { name: 'Start simulation' })).toBeDisabled()
  })
  it('labels the clock as simulated and moves it from the keyboard control', async () => {
    useMissionStore.getState().loadDemo()
    await useMissionStore.getState().calculate()
    useSimStore.setState({ endS: 6000 })
    show()
    expect(screen.getByRole('region', { name: 'Simulated mission clock' })).toBeInTheDocument()
    expect(screen.getByText('SIMULATED')).toBeInTheDocument()
    expect(document.querySelector('[data-sky]')).not.toBeNull()
    fireEvent.change(screen.getByRole('slider', { name: 'Mission clock' }), { target: { value: '1200' } })
    expect(useSimStore.getState().simS).toBe(1200)
  })

  it('shows the sky as soon as there is a habitat, before anything is calculated', async () => {
    useMissionStore.getState().setHabitat({ x: 700, y: 1500 })
    show()
    await waitFor(() => expect(document.querySelector('[data-sky]')).not.toBeNull())
    expect(document.querySelectorAll('[data-block]')).toHaveLength(0)
    expect(useMissionStore.getState().status).toBe('idle')
  })
})
