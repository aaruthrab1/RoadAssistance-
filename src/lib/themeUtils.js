export const THEME_STORAGE_KEY = 'roadsos_theme_preference'

export const THEME_OPTIONS = [
  { id: 'dark', label: 'Dark Mode' },
  { id: 'light', label: 'Light Mode' },
  { id: 'system', label: 'System Default' },
]

export const THEME_PREFERENCES = THEME_OPTIONS.map((o) => o.id)

export function normalizeThemePreference(value) {
  if (THEME_PREFERENCES.includes(value)) return value
  return 'dark'
}

export function getStoredThemePreference() {
  try {
    return normalizeThemePreference(localStorage.getItem(THEME_STORAGE_KEY))
  } catch {
    return 'dark'
  }
}

export function setStoredThemePreference(preference) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, normalizeThemePreference(preference))
  } catch {
    /* ignore */
  }
}

export function resolveTheme(preference = 'dark') {
  const pref = normalizeThemePreference(preference)
  if (pref === 'light') return 'light'
  if (pref === 'dark') return 'dark'
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: light)').matches) {
    return 'light'
  }
  return 'dark'
}

export function applyTheme(preference = 'dark') {
  if (typeof document === 'undefined') return resolveTheme(preference)
  const resolved = resolveTheme(preference)
  document.documentElement.setAttribute('data-theme', resolved)
  document.documentElement.style.colorScheme = resolved
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) {
    meta.setAttribute('content', resolved === 'light' ? '#eef2f7' : '#050816')
  }
  return resolved
}

export function initThemeFromStorage() {
  return applyTheme(getStoredThemePreference())
}
