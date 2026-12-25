import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { PALETTE, type PaletteName } from '../palette'

it('uses the same palette in the stylesheet', () => {
  const css = readFileSync('src/index.css', 'utf8')
  const token = (name: string) => css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6});`))?.[1]
  const expected: Record<string, PaletteName> = {
    bg: 'ground', surface: 'panel', raised: 'well', fg: 'ink', 'fg-2': 'ink2', 'fg-3': 'ink3', line: 'line', edge: 'edge',
    accent: 'dusk', out: 'dusk', ret: 'ink', science: 'hematite', notice: 'notice', ok: 'ok', bad: 'bad', warn: 'warn',
    night: 'night', day: 'butter', sand: 'sand',
  }
  expect(Object.fromEntries(Object.keys(expected).map((k) => [k, token(k)]))).toEqual(
    Object.fromEntries(Object.entries(expected).map(([k, p]) => [k, PALETTE[p]])),
  )
})

it('tells the browser the page is light, so native radios and menus match', () => {
  expect(readFileSync('index.html', 'utf8')).toContain('<meta name="color-scheme" content="light" />')
})
