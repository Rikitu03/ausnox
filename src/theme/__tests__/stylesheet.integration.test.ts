import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { PALETTES, type PaletteName, type Theme } from '../palette'

const css = readFileSync('src/index.css', 'utf8')
const blocks: Record<Theme, string> = {
  dark: css.match(/@theme \{([\s\S]*?)\n\}/)![1]!,
  light: css.match(/:root\[data-theme='light'\] \{([\s\S]*?)\n\}/)?.[1] ?? '',
}

const TOKENS: Record<string, PaletteName> = {
  bg: 'ground', surface: 'panel', raised: 'well', fg: 'ink', 'fg-2': 'ink2', 'fg-3': 'ink3', line: 'line', edge: 'edge',
  accent: 'dusk', 'accent-ink': 'panel', out: 'dusk', ret: 'ink', science: 'hematite', notice: 'notice', ok: 'ok', bad: 'bad', warn: 'warn',
  halo: 'halo', sand: 'sand',
}

it.each(['dark', 'light'] as const)('uses the same %s palette in the stylesheet', (theme) => {
  const token = (name: string) => blocks[theme].match(new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6});`))?.[1]
  expect(Object.fromEntries(Object.keys(TOKENS).map((k) => [k, token(k)]))).toEqual(
    Object.fromEntries(Object.entries(TOKENS).map(([k, p]) => [k, PALETTES[theme][p]])),
  )
})

it('leaves no colour fixed to one theme in the components', () => {
  const files = ['button.tsx', 'controls.tsx'].map((f) => readFileSync(`src/components/ui/${f}`, 'utf8')).join('\n')
  expect(files).not.toMatch(/bg-white|text-white|\[#/)
})

it('sets the saved theme before the first paint, so a light page never flashes dark', () => {
  const html = readFileSync('index.html', 'utf8')
  const page = new DOMParser().parseFromString(html, 'text/html')
  expect(page.documentElement.dataset.theme).toBe('dark')
  expect(page.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content).toBe(PALETTES.dark.ground)
  const script = page.head.querySelector('script:not([src])')!.textContent!
  const run = () => new Function('document', 'localStorage', script)(page, localStorage)
  localStorage.setItem('ausnox.theme', 'light')
  run()
  expect(page.documentElement.dataset.theme).toBe('light')
  expect(page.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content).toBe(PALETTES.light.ground)
})
