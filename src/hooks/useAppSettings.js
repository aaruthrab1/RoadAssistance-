import { useCallback, useEffect, useState } from 'react'
import { getAppSettings, setAppSettings } from '../lib/appSettings'

export function useAppSettings() {
  const [settings, setSettings] = useState(() => getAppSettings())

  useEffect(() => {
    const onChange = (e) => setSettings(e.detail || getAppSettings())
    window.addEventListener('roadsos:app-settings-changed', onChange)
    return () => window.removeEventListener('roadsos:app-settings-changed', onChange)
  }, [])

  const update = useCallback((partial) => {
    const next = setAppSettings(partial)
    setSettings(next)
    return next
  }, [])

  return { settings, update }
}
