import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { formatMargin } from '@/utils/format'
import { tween } from '@/utils/motion'
import { SettlingNumber } from '../SettlingNumber'

const spoken = () => screen.getByTestId('n').querySelector('.sr-only')!.textContent
const drawn = () => screen.getByTestId('n').querySelector('[aria-hidden]')!.textContent
const show = (value: number | null) => (
  <p data-testid="n">
    <SettlingNumber value={value} format={formatMargin} />
  </p>
)

describe('SettlingNumber', () => {
  it('gives screen readers the final value at once and never an intermediate one', async () => {
    const { rerender } = render(show(3600))
    expect(spoken()).toBe(formatMargin(3600))
    rerender(show(7200))
    expect(spoken()).toBe(formatMargin(7200))
    await waitFor(() => expect(drawn()).toBe(formatMargin(7200)))
  })
  it('shows an unknown value as unknown, not as a count', () => {
    const { rerender } = render(show(3600))
    rerender(show(null))
    expect(spoken()).toBe(formatMargin(null))
    expect(drawn()).toBe(formatMargin(null))
  })
  it('drops the old figure when a value that has already moved becomes unknown', async () => {
    const { rerender } = render(show(3600))
    rerender(show(7200))
    await waitFor(() => expect(drawn()).toBe(formatMargin(7200)))
    rerender(show(null))
    expect(drawn()).toBe(formatMargin(null))
    await new Promise((r) => setTimeout(r, 60))
    expect(drawn()).toBe(formatMargin(null))
  })
  it('drops the old figure when a value becomes unknown halfway', async () => {
    const { rerender } = render(show(3600))
    rerender(show(7200))
    rerender(show(null))
    await new Promise((r) => setTimeout(r, 60))
    expect(drawn()).toBe(formatMargin(null))
  })
})

describe('tween', () => {
  it('goes straight to the end when motion is reduced', () => {
    const match = window.matchMedia
    window.matchMedia = ((query: string) => ({ matches: query.includes('reduce'), media: query })) as unknown as typeof match
    const frame = vi.fn()
    const done = vi.fn()
    tween(500, frame, done)
    window.matchMedia = match
    expect(frame.mock.calls).toEqual([[1]])
    expect(done).toHaveBeenCalledOnce()
  })
  it('stops for good when cancelled', async () => {
    const frame = vi.fn()
    const done = vi.fn()
    tween(60, frame, done)()
    await new Promise((r) => setTimeout(r, 120))
    expect(frame.mock.calls.flat()).not.toContain(1)
    expect(done).not.toHaveBeenCalled()
  })
})
