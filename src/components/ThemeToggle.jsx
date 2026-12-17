import { Sun, Moon, Flower2, RefreshCw } from 'lucide-react'
import { applyTheme, useTheme } from '../theme'

const options = [
  { id: 'light', label: 'Light theme', Icon: Sun },
  { id: 'dark', label: 'Dark theme', Icon: Moon },
  { id: 'lily', label: 'Lily theme (flowers drawn in code)', Icon: Flower2 },
]

export default function ThemeToggle() {
  const theme = useTheme()

  return (
    <div className="flex items-center gap-2">
      {theme === 'lily' && (
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event('lily:rebloom'))}
          className="p-2 rounded-full border border-borderSubtle text-textMuted hover:text-accentNavy hover:bg-borderSubtle/30 transition-colors bg-bgCard/50 backdrop-blur-md shadow-sm"
          title="Re-bloom: grow a new random bouquet"
          aria-label="Re-bloom the flowers"
        >
          <RefreshCw size={16} />
        </button>
      )}
      <div
        role="radiogroup"
        aria-label="Theme"
        className="flex items-center gap-0.5 p-1 rounded-full border border-borderSubtle bg-bgCard/50 backdrop-blur-md shadow-sm"
      >
        {options.map(({ id, label, Icon }) => {
          const active = theme === id
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={label}
              title={label}
              onClick={() => applyTheme(id)}
              className={`p-1.5 rounded-full transition-colors ${
                active
                  ? 'bg-accentNavy text-white shadow-sm'
                  : 'text-textMuted hover:text-textMain hover:bg-borderSubtle/40'
              }`}
            >
              <Icon size={16} />
            </button>
          )
        })}
      </div>
    </div>
  )
}
