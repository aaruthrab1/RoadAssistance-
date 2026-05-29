import { distanceKm, formatDistance } from './places'

const OSRM_BASE = 'https://router.project-osrm.org/route/v1/driving'
const RECALC_DISTANCE_KM = 0.075

export function formatRouteDuration(minutes) {
  const m = Math.max(1, Math.round(minutes))
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const rem = m % 60
  return rem ? `${h} h ${rem} min` : `${h} h`
}

export function hasSignificantLocationChange(prev, next, thresholdKm = RECALC_DISTANCE_KM) {
  if (!prev || !next) return true
  return (
    distanceKm(prev.lat, prev.lng, next.lat, next.lng) >= thresholdKm
  )
}

function buildStraightLineRoute(origin, destination) {
  const dist = distanceKm(origin.lat, origin.lng, destination.lat, destination.lng)
  const durationMin = Math.max(1, Math.round((dist / 35) * 60))
  return {
    coordinates: [
      [origin.lat, origin.lng],
      [destination.lat, destination.lng],
    ],
    distanceKm: dist,
    durationMin,
    isApproximate: true,
    warning: 'Live route unavailable. Showing approximate direction.',
  }
}

/**
 * @param {{ lat: number, lng: number }} origin
 * @param {{ lat: number, lng: number, name?: string }} destination
 */
export async function fetchDrivingRoute(origin, destination) {
  if (origin?.lat == null || origin?.lng == null || destination?.lat == null || destination?.lng == null) {
    throw new Error('Invalid coordinates for routing')
  }

  const url = `${OSRM_BASE}/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`

  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`Routing HTTP ${res.status}`)
    const data = await res.json()
    if (data.code !== 'Ok' || !data.routes?.[0]) throw new Error(data.message || 'No route')

    const leg = data.routes[0]
    const coordinates = leg.geometry.coordinates.map(([lng, lat]) => [lat, lng])

    return {
      coordinates,
      distanceKm: leg.distance / 1000,
      durationMin: Math.max(1, Math.round(leg.duration / 60)),
      isApproximate: false,
      warning: null,
    }
  } catch {
    return buildStraightLineRoute(origin, destination)
  }
}

export function destinationFromPlace(place) {
  if (!place || place.lat == null || place.lng == null) return null
  return {
    lat: place.lat,
    lng: place.lng,
    name: place.name || place.title || 'Destination',
    phone: place.phone || null,
    categoryId: place.categoryId || null,
  }
}

export function buildMapDirectionsPath(destination) {
  if (!destination) return '/map'
  const params = new URLSearchParams({
    destLat: String(destination.lat),
    destLng: String(destination.lng),
    destName: destination.name || 'Destination',
  })
  if (destination.categoryId) params.set('category', destination.categoryId)
  return `/map?${params.toString()}`
}

export function formatRouteDistance(km) {
  return formatDistance(km)
}
