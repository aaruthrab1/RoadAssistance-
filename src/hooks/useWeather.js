import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchWeather, getWeatherCoords } from '../lib/weatherApi'
import { FETCH_TIMEOUT_MS, logFetch } from '../lib/fetchUtils'

const PAGE = 'Weather'

export function useWeather({ location, locLoading = false } = {}) {
  const mountedRef = useRef(true)
  const [weather, setWeather] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [usingFallback, setUsingFallback] = useState(false)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const load = useCallback(async () => {
    const coords = getWeatherCoords(location)
    logFetch('fetch started', PAGE, null, coords)
    if (mountedRef.current) {
      setLoading(true)
      setError(null)
    }

    try {
      const data = await fetchWeather(coords.lat, coords.lng)
      if (mountedRef.current) {
        setWeather({
          ...data,
          usingFallback: !coords.fromGps,
          cityLabel: coords.cityLabel,
        })
        setUsingFallback(!coords.fromGps)
      }
      logFetch('fetch success', PAGE, null, { temp: data.temperature, fallback: !coords.fromGps })
    } catch (err) {
      const msg = err?.message || 'Weather unavailable'
      logFetch('fetch failed', PAGE, null, { error: msg })
      if (mountedRef.current) {
        setError(msg)
        setWeather(null)
      }
    } finally {
      logFetch('loading false', PAGE, null)
      if (mountedRef.current) setLoading(false)
    }
  }, [location?.latitude, location?.longitude])

  useEffect(() => {
    if (location) {
      load()
      return undefined
    }
    if (!locLoading) {
      load()
      return undefined
    }
    const t = window.setTimeout(load, FETCH_TIMEOUT_MS)
    return () => window.clearTimeout(t)
  }, [location?.latitude, location?.longitude, locLoading, load])

  useEffect(() => {
    if (!loading) return undefined
    const safetyTimer = window.setTimeout(() => {
      logFetch('loading false (safety timeout)', PAGE, null)
      if (mountedRef.current) {
        setLoading(false)
        setError((prev) => prev || 'Weather unavailable')
      }
    }, FETCH_TIMEOUT_MS + 500)
    return () => window.clearTimeout(safetyTimer)
  }, [loading])

  return { weather, loading, error, usingFallback, reload: load }
}
