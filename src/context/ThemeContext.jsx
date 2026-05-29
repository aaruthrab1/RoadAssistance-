import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from './AuthContext'
import { useToast } from './ToastContext'
import { profileToForm } from '../lib/profileUtils'
import { withTimeout, toFetchError } from '../lib/fetchUtils'
import {
  THEME_OPTIONS,
  applyTheme,
  getStoredThemePreference,
  normalizeThemePreference,
  setStoredThemePreference,
  resolveTheme,
} from '../lib/themeUtils'

const ThemeContext = createContext(null)

export function ThemeProvider({ children }) {
  const { user, profile, upsertProfile } = useAuth()
  const { toast } = useToast()
  const [preference, setPreference] = useState(() => getStoredThemePreference())
  const [savingTheme, setSavingTheme] = useState(false)
  const syncedProfileTheme = useRef(false)

  useEffect(() => {
    applyTheme(preference)
  }, [preference])

  useEffect(() => {
    if (preference !== 'system') return undefined
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyTheme('system')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [preference])

  useEffect(() => {
    const fromProfile = profile?.theme_preference
    if (!fromProfile || syncedProfileTheme.current) return
    const normalized = normalizeThemePreference(fromProfile)
    syncedProfileTheme.current = true
    setPreference(normalized)
    setStoredThemePreference(normalized)
    applyTheme(normalized)
  }, [profile?.theme_preference])

  useEffect(() => {
    if (!user?.id) syncedProfileTheme.current = false
  }, [user?.id])

  const setTheme = useCallback(
    async (nextPreference) => {
      const pref = normalizeThemePreference(nextPreference)
      setPreference(pref)
      setStoredThemePreference(pref)
      applyTheme(pref)

      if (!user) return

      setSavingTheme(true)
      try {
        await withTimeout(
          upsertProfile({
            ...profileToForm(profile),
            theme_preference: pref,
            profile_completed: profile?.profile_completed || profile?.setup_complete || false,
          }),
          undefined,
          'theme save'
        )
      } catch (err) {
        toast(`${toFetchError(err)} Theme kept locally.`, 'error')
      } finally {
        setSavingTheme(false)
      }
    },
    [user, profile, upsertProfile, toast]
  )

  const value = useMemo(
    () => ({
      preference,
      resolvedTheme: resolveTheme(preference),
      setTheme,
      savingTheme,
      options: THEME_OPTIONS,
    }),
    [preference, setTheme, savingTheme]
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider')
  return ctx
}

export function useThemeOptional() {
  return useContext(ThemeContext)
}
