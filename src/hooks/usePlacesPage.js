import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useGeolocation } from './useGeolocation'
import { searchNearbyPlaces } from '../lib/demoPlaces'
import { DEFAULT_MAP_CENTER, getMapCategories } from '../lib/places'
import { FETCH_TIMEOUT_MS, logFetch } from '../lib/fetchUtils'

const PAGE = 'MapPlaces'

export function usePlacesPage(defaultCategory = 'all', { profile } = {}) {
  const { getLocation, location, loading: locLoading, error: locError } = useGeolocation()
  const searchGen = useRef(0)
  const mountedRef = useRef(true)

  const fuelType = profile?.fuel_type
  const categories = useMemo(() => getMapCategories(fuelType), [fuelType])

  const [category, setCategoryState] = useState(defaultCategory)
  const [places, setPlaces] = useState([])
  const [searching, setSearching] = useState(false)
  const [placesError, setPlacesError] = useState(null)
  const [query, setQuery] = useState('')
  const [usingFallbackLocation, setUsingFallbackLocation] = useState(false)

  const setCategory = useCallback(
    (id) => {
      const resolved = id === 'ev' ? 'ev_charging' : id
      if (resolved !== 'all' && !categories[resolved]) return
      setCategoryState(resolved)
    },
    [categories]
  )

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const requestLocation = useCallback(async () => {
    setPlacesError(null)
    logFetch('fetch started', `${PAGE} location`, profile?.id)
    try {
      await getLocation()
      logFetch('fetch success', `${PAGE} location`, profile?.id)
    } catch (e) {
      logFetch('fetch failed', `${PAGE} location`, profile?.id, { error: e.message })
      setPlacesError(e.message)
    }
  }, [getLocation, profile?.id])

  useEffect(() => {
    requestLocation()
  }, [requestLocation])

  useEffect(() => {
    if (!locLoading) return undefined
    const safetyTimer = window.setTimeout(() => {
      logFetch('loading false (safety timeout)', `${PAGE} location`, profile?.id)
    }, FETCH_TIMEOUT_MS + 500)
    return () => window.clearTimeout(safetyTimer)
  }, [locLoading, profile?.id])

  const searchCenter = useMemo(() => {
    if (location) {
      return { latitude: location.latitude, longitude: location.longitude, fromGps: true }
    }
    return {
      latitude: DEFAULT_MAP_CENTER.latitude,
      longitude: DEFAULT_MAP_CENTER.longitude,
      fromGps: false,
    }
  }, [location])

  const runSearch = useCallback(() => {
    const gen = ++searchGen.current
    setSearching(true)
    setPlacesError(null)

    const useFallback = !location
    setUsingFallbackLocation(useFallback)

    window.setTimeout(() => {
      if (gen !== searchGen.current || !mountedRef.current) return

      try {
        const results = searchNearbyPlaces({
          lat: searchCenter.latitude,
          lng: searchCenter.longitude,
          categoryId: category,
          keyword: query,
        })
        setPlaces(results)
        logFetch('fetch success', `${PAGE} search`, profile?.id, {
          count: results.length,
          category,
          fallback: useFallback,
        })
      } catch (e) {
        const msg = e.message || 'Search failed'
        logFetch('fetch failed', `${PAGE} search`, profile?.id, { error: msg })
        setPlacesError(msg)
        setPlaces([])
      } finally {
        if (gen === searchGen.current && mountedRef.current) setSearching(false)
      }
    }, 400)
  }, [location, searchCenter, category, query, profile?.id])

  useEffect(() => {
    if (locLoading) return
    runSearch()
  }, [locLoading, location, category, runSearch])

  useEffect(() => {
    if (locLoading) return
    if (!query) return
    const t = window.setTimeout(runSearch, 350)
    return () => window.clearTimeout(t)
  }, [query, locLoading, runSearch])

  useEffect(() => {
    if (category === 'ev') setCategoryState('ev_charging')
  }, [category])

  const centerOnUser = async () => {
    await requestLocation()
  }

  const mapCenter = [searchCenter.latitude, searchCenter.longitude]
  const userPosition = location ? [location.latitude, location.longitude] : null

  return {
    mapCenter,
    userPosition,
    location,
    locLoading,
    locError,
    usingFallbackLocation,
    category,
    setCategory,
    places,
    searching,
    placesError,
    query,
    setQuery,
    runSearch,
    centerOnUser,
    requestLocation,
    getLocation,
    categories,
    defaultCityLabel: DEFAULT_MAP_CENTER.label,
  }
}
