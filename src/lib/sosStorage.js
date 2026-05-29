import { cacheLastKnownLocationSnapshot } from './offlineEmergencyCache'

const LOCAL_SOS_KEY = 'roadsos_local_emergencies'
const LAST_LOCATION_KEY = 'last_known_location'
const LEGACY_LAST_LOCATION_KEY = 'roadsos_last_known_location'

export function saveLastKnownLocation(coords) {
  if (!coords?.latitude || !coords?.longitude) return null
  const entry = {
    latitude: coords.latitude,
    longitude: coords.longitude,
    accuracy: coords.accuracy ?? null,
    last_updated: coords.last_updated || new Date().toISOString(),
    savedAt: coords.last_updated || new Date().toISOString(),
  }
  try {
    localStorage.setItem(LAST_LOCATION_KEY, JSON.stringify(entry))
    cacheLastKnownLocationSnapshot()
  } catch {
    /* ignore quota errors */
  }
  return entry
}

export function getLastKnownLocation() {
  try {
    let raw = localStorage.getItem(LAST_LOCATION_KEY)
    if (!raw) {
      raw = localStorage.getItem(LEGACY_LAST_LOCATION_KEY)
      if (raw) {
        localStorage.setItem(LAST_LOCATION_KEY, raw)
        localStorage.removeItem(LEGACY_LAST_LOCATION_KEY)
      }
    }
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed?.latitude == null || parsed?.longitude == null) return null
    if (!parsed.last_updated && parsed.savedAt) {
      parsed.last_updated = parsed.savedAt
    }
    return parsed
  } catch {
    return null
  }
}

export function saveLocalEmergency(userId, request) {
  const key = `${LOCAL_SOS_KEY}_${userId}`
  let list = []
  try {
    list = JSON.parse(localStorage.getItem(key) || '[]')
  } catch {
    list = []
  }
  const entry = {
    id: `local-er-${Date.now()}`,
    status: 'active',
    created_at: new Date().toISOString(),
    _local: true,
    ...request,
  }
  list.unshift(entry)
  localStorage.setItem(key, JSON.stringify(list))
  return entry
}

export function getLocalEmergencies(userId) {
  if (!userId) return []
  try {
    const raw = localStorage.getItem(`${LOCAL_SOS_KEY}_${userId}`)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function clearLastKnownLocation() {
  try {
    localStorage.removeItem(LAST_LOCATION_KEY)
  } catch {
    /* ignore */
  }
}

export function clearLocalSosDrafts(userId) {
  if (!userId) return
  try {
    localStorage.removeItem(`${LOCAL_SOS_KEY}_${userId}`)
  } catch {
    /* ignore */
  }
}

export function notifySosSent() {
  window.dispatchEvent(new CustomEvent('roadsos:sos-sent'))
}

export { loadDemoTrustedContacts as getDemoTrustedContacts } from './trustedContactsUtils'
