import { useCallback, useEffect, useRef, useState } from 'react'
import {
  fetchDrivingRoute,
  destinationFromPlace,
  hasSignificantLocationChange,
} from '../lib/routing'

/**
 * In-app navigation: route on map + bottom panel (preview / live navigation).
 */
export function useInAppNavigation({ location, getLocation }) {
  const [destination, setDestination] = useState(null)
  const [route, setRoute] = useState(null)
  const [mode, setMode] = useState('idle') // idle | preview | navigating
  const [routeLoading, setRouteLoading] = useState(false)
  const lastCalcOrigin = useRef(null)
  // Live GPS updates come from the app-wide LocationTracker + useGeolocation subscription.
  const activeLocation = location
  const isActive = mode === 'preview' || mode === 'navigating'

  const clearNavigation = useCallback(() => {
    setDestination(null)
    setRoute(null)
    setMode('idle')
    setRouteLoading(false)
    lastCalcOrigin.current = null
  }, [])

  const startDirections = useCallback(
    async (destInput) => {
      const dest =
        destInput?.lat != null ? destInput : destinationFromPlace(destInput)
      if (!dest?.lat || !dest?.lng) return

      if (!location && getLocation) {
        try {
          await getLocation()
        } catch {
          /* fallback map center */
        }
      }

      setDestination(dest)
      setMode('preview')
      lastCalcOrigin.current = null
      setRoute(null)
    },
    [location, getLocation]
  )

  const startNavigation = useCallback(() => {
    if (!destination) return
    setMode('navigating')
  }, [destination])

  const closePreview = useCallback(() => {
    clearNavigation()
  }, [clearNavigation])

  const endNavigation = useCallback(() => {
    clearNavigation()
  }, [clearNavigation])

  // Fetch / recalculate route when origin or destination changes
  useEffect(() => {
    if (!isActive || !destination || !activeLocation) return

    const origin = { lat: activeLocation.latitude, lng: activeLocation.longitude }
    if (!hasSignificantLocationChange(lastCalcOrigin.current, origin) && lastCalcOrigin.current) return

    let cancelled = false
    ;(async () => {
      setRouteLoading(true)
      try {
        const result = await fetchDrivingRoute(origin, {
          lat: destination.lat,
          lng: destination.lng,
        })
        if (!cancelled) {
          setRoute(result)
          lastCalcOrigin.current = origin
        }
      } finally {
        if (!cancelled) setRouteLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [
    activeLocation?.latitude,
    activeLocation?.longitude,
    destination?.lat,
    destination?.lng,
    isActive,
  ])

  return {
    destination,
    route,
    mode,
    routeLoading,
    isActive,
    activeLocation,
    startDirections,
    startNavigation,
    closePreview,
    endNavigation,
    clearNavigation,
    destinationFromPlace,
  }
}
