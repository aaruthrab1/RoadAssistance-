/** Haversine distance in km */
export function distanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function formatDistance(km) {
  if (km < 1) return `${Math.round(km * 1000)} m`
  return `${km.toFixed(1)} km`
}

/** Default map center when GPS unavailable (Bengaluru) */
export const DEFAULT_MAP_CENTER = {
  latitude: 12.9716,
  longitude: 77.5946,
  label: 'Bengaluru',
}

/** Map category chips */
export const MAP_CATEGORIES = {
  all: { label: 'All' },
  hospital: { label: 'Hospital' },
  trauma: { label: 'Trauma' },
  police: { label: 'Police' },
  petrol: { label: 'Petrol' },
  mechanic: { label: 'Mechanic' },
  towing: { label: 'Towing' },
  ev_charging: { label: 'EV Charging' },
  pharmacy: { label: 'Pharmacy' },
  atm: { label: 'ATM' },
  safe_zone: { label: 'Safe Zone' },
}

/** @deprecated use MAP_CATEGORIES */
export const PLACE_CATEGORIES = MAP_CATEGORIES

export function isEvFuelType(fuelType) {
  if (!fuelType) return false
  const f = String(fuelType).toLowerCase()
  return f.includes('electric') || f === 'ev'
}

/** All map filter chips (EV Charging always available as a filter). */
export function getMapCategories() {
  return { ...MAP_CATEGORIES }
}

/** Optional secondary action — open Google Maps in browser (not used for primary Directions). */
export function getDirectionsUrl(lat, lng, originLat, originLng) {
  const destination = `${lat},${lng}`
  if (originLat != null && originLng != null) {
    return `https://www.google.com/maps/dir/?api=1&origin=${originLat},${originLng}&destination=${destination}&travelmode=driving`
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${destination}&travelmode=driving`
}

export function getCallUrl(phone) {
  const cleaned = String(phone).replace(/\D/g, '')
  if (!cleaned) return '#'
  return `tel:+${cleaned.startsWith('91') ? cleaned : `91${cleaned}`}`
}

export function getWhatsAppUrl(phone, text) {
  const cleaned = String(phone).replace(/\D/g, '')
  const num = cleaned.startsWith('91') ? cleaned : `91${cleaned}`
  return `https://wa.me/${num}?text=${encodeURIComponent(text)}`
}
