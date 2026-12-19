import { MoonIcon, SunIcon } from '@/components/ui/icons'
import { setTheme, useTheme } from '@/stores/theme'

export function ThemeToggle() {
  const theme = useTheme()
  const next = theme === 'dark' ? 'light' : 'dark'
  const label = `Switch to ${next} theme`

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => setTheme(next)}
      className="inline-flex size-9 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-fg"
    >
      {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
    </button>
  )
}
