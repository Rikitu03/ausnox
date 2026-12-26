import { Moon, Sun } from 'lucide-react'
import { useThemeStore } from '@/theme/themeStore'

/** Dark and light as a slider: a small sky, with the moon or the sun as its thumb. */
export function ThemeSwitch() {
  const dark = useThemeStore((s) => s.theme === 'dark')
  const setTheme = useThemeStore((s) => s.setTheme)
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      className="theme-switch"
    >
      <span className="theme-track" aria-hidden>
        <Moon />
        <Sun />
        <span className="theme-thumb">{dark ? <Moon /> : <Sun />}</span>
      </span>
    </button>
  )
}
