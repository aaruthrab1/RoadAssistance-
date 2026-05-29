import { getLastKnownLocation, saveLastKnownLocation } from './sosStorage'
import { shouldUseLastKnownFallback } from './appSettings'

const STALE_MS = 2 * 60 * 1000
const WATCH_OPTIONS = {
  enableHighAccuracy: true,
  maximumAge: 5000,
  timeout: 30000,
}

const GEO_OPTIONS = {
  enableHighAccuracy: true,
  maximumAge: 10000,
  timeout: 15000,
}

let watchId = null
let staleIntervalId = null
let sharingEnabled = true
let subscriberId = 0
const subscribers = new Map()

let state = {
  location: null,
  lastUpdated: null,
  isLive: false,
  usingLastKnown: false,
  error: null,
  loading: true,
}

function cloneState() {
  return { ...state, location: state.location ? { ...state.location } : null }
}

function notify() {
  const snapshot = cloneState()
  subscribers.forEach((fn) => fn(snapshot))
}

function coordsFromPosition(pos) {
  return {
    latitude: pos.coords.latitude,
    longitude: pos.coords.longitude,
    accuracy: pos.coords.accuracy ?? null,
    last_updated: new Date().toISOString(),
  }
}

function applyLiveLocation(coords) {
  state = {
    location: coords,
    lastUpdated: coords.last_updated,
    isLive: true,
    usingLastKnown: false,
    error: null,
    loading: false,
  }
  saveLastKnownLocation(coords)
  notify()
}

function applyFallbackLocation(last) {
  const coords = {
    latitude: last.latitude,
    longitude: last.longitude,
    accuracy: last.accuracy ?? null,
    last_updated: last.last_updated || last.savedAt || new Date().toISOString(),
  }
  state = {
    location: coords,
    lastUpdated: coords.last_updated,
    isLive: false,
    usingLastKnown: true,
    error: 'Using last known location',
    loading: false,
  }
  notify()
}

function handleWatchError(err) {
  const last = getLastKnownLocation()
  const canFallback = shouldUseLastKnownFallback() && last?.latitude != null

  if (canFallback) {
    applyFallbackLocation(last)
    return
  }

  const msg =
    err?.code === 1
      ? 'Location permission denied'
      : err?.code === 2
        ? 'Location unavailable'
        : 'Location request timed out'

  state = {
    ...state,
    isLive: false,
    usingLastKnown: false,
    error: msg,
    loading: false,
  }
  notify()
}

function requestFreshPosition(label = 'refresh') {
  if (!navigator.geolocation || !sharingEnabled) return

  navigator.geolocation.getCurrentPosition(
    (pos) => applyLiveLocation(coordsFromPosition(pos)),
    (err) => {
      console.log(`[RoadSOS] geolocation ${label} failed`, err?.message)
      handleWatchError(err)
    },
    GEO_OPTIONS
  )
}

function refreshIfStale() {
  if (!sharingEnabled || !navigator.geolocation) return
  if (!state.lastUpdated) {
    requestFreshPosition('stale-refresh')
    return
  }
  const age = Date.now() - new Date(state.lastUpdated).getTime()
  if (age >= STALE_MS) {
    console.log('[RoadSOS] geolocation stale — auto refresh')
    requestFreshPosition('stale-refresh')
  }
}

function startStaleMonitor() {
  if (staleIntervalId != null) return
  staleIntervalId = window.setInterval(refreshIfStale, 30000)
}

function stopStaleMonitor() {
  if (staleIntervalId != null) {
    window.clearInterval(staleIntervalId)
    staleIntervalId = null
  }
}

export function setLocationSharingEnabled(enabled) {
  sharingEnabled = enabled !== false
  if (sharingEnabled) {
    startLocationTracking()
  } else {
    stopLocationTracking()
  }
}

export function startLocationTracking() {
  if (!sharingEnabled || typeof navigator === 'undefined' || !navigator.geolocation) {
    state = { ...state, loading: false, error: 'Geolocation is not supported' }
    notify()
    return
  }

  if (watchId != null) return

  const cached = getLastKnownLocation()
  if (cached?.latitude != null && !state.location) {
    applyFallbackLocation(cached)
  }

  state = { ...state, loading: true, error: null }
  notify()

  watchId = navigator.geolocation.watchPosition(
    (pos) => applyLiveLocation(coordsFromPosition(pos)),
    (err) => handleWatchError(err),
    WATCH_OPTIONS
  )

  startStaleMonitor()
  requestFreshPosition('initial')
}

export function stopLocationTracking() {
  if (watchId != null && navigator.geolocation) {
    navigator.geolocation.clearWatch(watchId)
    watchId = null
  }
  stopStaleMonitor()
  state = { ...state, isLive: false, loading: false }
  notify()
}

export function getLocationState() {
  return cloneState()
}

export function subscribeLocation(callback) {
  const id = ++subscriberId
  subscribers.set(id, callback)
  callback(cloneState())
  return () => subscribers.delete(id)
}

export function getLocationSnapshot() {
  return state.location
}

/** One-shot refresh; resolves with best available coords. */
export function refreshLocationNow() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported'))
      return
    }

    if (state.location?.latitude != null && state.isLive) {
      resolve(state.location)
      return
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = coordsFromPosition(pos)
        applyLiveLocation(coords)
        resolve(coords)
      },
      (err) => {
        const last = getLastKnownLocation()
        if (shouldUseLastKnownFallback() && last?.latitude != null) {
          applyFallbackLocation(last)
          resolve(state.location)
          return
        }
        if (state.location?.latitude != null) {
          resolve(state.location)
          return
        }
        handleWatchError(err)
        reject(new Error(state.error || 'Location unavailable'))
      },
      GEO_OPTIONS
    )
  })
}

export function formatLocationAge(iso) {
  if (!iso) return null
  const ms = Date.now() - new Date(iso).getTime()
  if (Number.isNaN(ms) || ms < 0) return null
  const seconds = Math.floor(ms / 1000)
  if (seconds < 60) return `${seconds} second${seconds === 1 ? '' : 's'}`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'}`
  const hours = Math.floor(minutes / 60)
  return `${hours} hour${hours === 1 ? '' : 's'}`
}
