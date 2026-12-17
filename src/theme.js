import { useSyncExternalStore } from 'react'

// Three themes: the original light / dark looks, plus "lily" (a dark theme with
// generative flowers in the background). The initial theme is applied by an
// inline script in index.html before React loads, to avoid a flash.
export const THEMES = ['light', 'dark', 'lily']

export function getTheme() {
  const c = document.documentElement.classList
  if (c.contains('theme-lily')) return 'lily'
  return c.contains('dark') ? 'dark' : 'light'
}

export function applyTheme(theme) {
  const c = document.documentElement.classList
  c.toggle('dark', theme !== 'light')
  c.toggle('theme-lily', theme === 'lily')
  try {
    localStorage.setItem('theme', theme)
  } catch {
    // storage can be unavailable (private mode); the theme still applies
  }
  // Canvas backgrounds listen to this to pick up the new colours.
  window.dispatchEvent(new Event('themeChanged'))
}

function subscribe(callback) {
  window.addEventListener('themeChanged', callback)
  return () => window.removeEventListener('themeChanged', callback)
}

export function useTheme() {
  return useSyncExternalStore(subscribe, getTheme, () => 'light')
}
