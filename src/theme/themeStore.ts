import { create } from 'zustand'
import { prefersReducedMotion } from '@/utils/motion'
import { PALETTES, type Theme } from './palette'

/** index.html reads the same key before the first paint. */
export const THEME_KEY = 'ausnox.theme'

function saved(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

function paint(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.querySelector<HTMLMetaElement>('meta[name=theme-color]')?.setAttribute('content', PALETTES[theme].ground)
}

interface ThemeState {
  theme: Theme
  setTheme(theme: Theme): void
}

/** Dark unless this browser last chose light. The page, the map, the 3D scene and the charts all follow it. */
export const useThemeStore = create<ThemeState>((set) => ({
  theme: saved(),
  setTheme(theme) {
    const change = () => {
      paint(theme)
      set({ theme })
    }
    try {
      localStorage.setItem(THEME_KEY, theme)
    } catch {
      // Private browsing: the choice lasts for this visit.
    }
    if (prefersReducedMotion() || !document.startViewTransition) return change()
    // One cross-fade of the whole page, map included, instead of hundreds of colour transitions.
    const fade = document.startViewTransition(change)
    // A second press cuts the first fade short, which is not an error.
    fade.ready.catch(() => {})
  },
}))

/** The colours of the current theme, for drawing code that CSS cannot reach. */
export const usePalette = () => PALETTES[useThemeStore((s) => s.theme)]
export const currentPalette = () => PALETTES[useThemeStore.getState().theme]
