import { useState, useEffect, useCallback } from 'react'
import {
  subscribeLocation,
  refreshLocationNow,
  formatLocationAge,
} from '../lib/locationTracking'

export function useGeolocation() {
  const [geo, setGeo] = useState(() => ({
    location: null,
    lastUpdated: null,
    isLive: false,
    usingLastKnown: false,
    error: null,
    loading: true,
  }))
  const [, setAgeTick] = useState(0)

  useEffect(() => subscribeLocation(setGeo), [])

  useEffect(() => {
    const id = window.setInterval(() => setAgeTick((t) => t + 1), 5000)
    return () => window.clearInterval(id)
  }, [])

  const getLocation = useCallback(() => refreshLocationNow(), [])

  const ageLabel = formatLocationAge(geo.lastUpdated)

  return {
    location: geo.location,
    lastUpdated: geo.lastUpdated,
    isLive: geo.isLive,
    usingLastKnown: geo.usingLastKnown,
    ageLabel,
    error: geo.error,
    loading: geo.loading,
    getLocation,
  }
}
