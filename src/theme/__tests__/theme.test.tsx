import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ThemeSwitch } from '@/components/layout/ThemeSwitch'
import { PALETTES } from '../palette'
import { THEME_KEY, useThemeStore } from '../themeStore'

const root = document.documentElement

beforeEach(() => {
  localStorage.clear()
  useThemeStore.getState().setTheme('dark')
})
afterEach(() => vi.restoreAllMocks())

it('starts dark, whatever the system prefers, and comes back in the theme chosen last time', async () => {
  localStorage.clear()
  vi.resetModules()
  expect((await import('../themeStore')).useThemeStore.getState().theme).toBe('dark')
  localStorage.setItem(THEME_KEY, 'light')
  vi.resetModules()
  expect((await import('../themeStore')).useThemeStore.getState().theme).toBe('light')
  localStorage.setItem(THEME_KEY, 'purple')
  vi.resetModules()
  expect((await import('../themeStore')).useThemeStore.getState().theme).toBe('dark')
})

it('is one switch that changes the page, the browser bar and the saved choice, with mouse or keyboard', async () => {
  const user = userEvent.setup()
  const bar = document.head.appendChild(Object.assign(document.createElement('meta'), { name: 'theme-color' }))
  render(<ThemeSwitch />)
  const control = screen.getByRole('switch', { name: 'Dark mode' })
  expect(control).toBeChecked()
  await user.click(control)
  expect(control).not.toBeChecked()
  expect(root.dataset.theme).toBe('light')
  expect(bar.content).toBe(PALETTES.light.ground)
  expect(localStorage.getItem(THEME_KEY)).toBe('light')
  await user.keyboard('[Space]')
  expect(control).toBeChecked()
  expect(root.dataset.theme).toBe('dark')
  bar.remove()
})

it('still switches when the browser refuses to store the choice', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  useThemeStore.getState().setTheme('light')
  expect(root.dataset.theme).toBe('light')
})
