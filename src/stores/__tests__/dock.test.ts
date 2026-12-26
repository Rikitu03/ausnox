import { beforeEach, describe, expect, it, vi } from 'vitest'
import { services } from '@/services'
import { useDataStore } from '../dataStore'
import { useMissionStore } from '../missionStore'
import { DEFAULT_DOCK, loadDock, useUiStore } from '../uiStore'

const ui = () => useUiStore.getState()

beforeEach(async () => {
  window.localStorage.clear()
  services.demo!.set('nominal')
  await useDataStore.getState().init()
  useMissionStore.getState().reset()
  useUiStore.setState({ view: 'control', dock: structuredClone(DEFAULT_DOCK), detent: 'half', revealSeq: 0, placement: null, placementIssue: null, focusMode: false })
})

describe('saved dock layout', () => {
  it('starts open on the first tab, whatever an older version or a corrupt value left behind', () => {
    window.localStorage.setItem('ausnox.panels.v1', '{"control":{"left":false,"right":false}}')
    expect(loadDock()).toEqual(DEFAULT_DOCK)
    for (const bad of ['{', 'null', '[]', '{"control":5}', '{"control":{"open":"no","tab":"third"}}']) {
      window.localStorage.setItem('ausnox.dock.v2', bad)
      expect(loadDock()).toEqual(DEFAULT_DOCK)
    }
  })
  it('remembers what was chosen, per view', () => {
    ui().setDockOpen('terrain', false)
    ui().setDockTab('control', 'second')
    expect(loadDock()).toEqual({ ...DEFAULT_DOCK, terrain: { open: false, tab: 'first' }, control: { open: true, tab: 'second' } })
  })
})

describe('calculateMission', () => {
  it('stays on Setup when an input is missing', () => {
    ui().calculateMission()
    expect(useMissionStore.getState().issues.length).toBeGreaterThan(0)
    expect(ui().dock.control.tab).toBe('first')
    expect(ui().revealSeq).toBe(0)
  })
  it('moves to Result and asks for one reveal; an edit afterwards does neither', async () => {
    useMissionStore.getState().loadDemo()
    ui().calculateMission()
    expect(ui().dock.control.tab).toBe('second')
    expect(ui().detent).toBe('half')
    expect(ui().revealSeq).toBe(1)
    await vi.waitFor(() => expect(useMissionStore.getState().status).toBe('done'))

    ui().setDockTab('control', 'first')
    useMissionStore.getState().setStopDuration('destination', 45)
    await vi.waitFor(() => expect(useMissionStore.getState()).toMatchObject({ status: 'done', stale: false }))
    expect(ui().dock.control.tab).toBe('first')
    expect(ui().revealSeq).toBe(1)
  })
})

describe('placing a location', () => {
  it('clears the way for the map, then brings Setup back when the spot is refused', () => {
    useUiStore.setState({ dock: { ...DEFAULT_DOCK, control: { open: false, tab: 'second' } }, focusMode: true })
    ui().startPlacement('habitat')
    expect(ui().detent).toBe('peek')
    expect(ui().attemptPlace('habitat', { x: 1500, y: 2080 })).toBe(false)
    expect(ui()).toMatchObject({ detent: 'half', focusMode: false })
    expect(ui().dock.control).toEqual({ open: true, tab: 'first' })
  })
  it('returns to the panel after a good placement', () => {
    ui().startPlacement('habitat')
    expect(ui().attemptPlace('habitat', { x: 700, y: 1500 })).toBe(true)
    expect(ui().detent).toBe('half')
  })
})
