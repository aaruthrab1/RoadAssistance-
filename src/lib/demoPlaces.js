import { distanceKm, formatDistance, MAP_CATEGORIES } from './places'

const CATEGORY_LABELS = {
  petrol: 'Petrol',
  hospital: 'Hospital',
  trauma: 'Trauma',
  police: 'Police',
  atm: 'ATM',
  mechanic: 'Mechanic',
  towing: 'Towing',
  ev_charging: 'EV Charging',
  pharmacy: 'Pharmacy',
  safe_zone: 'Safe Zone',
}

/** Demo POI templates — positions generated around user GPS or default city (free, no API) */
const TEMPLATES = {
  petrol: [
    { name: 'Indian Oil Petrol Pump', phone: '18002334747', rating: 4.2, address: 'Highway Exit', open: true },
    { name: 'HP Fuel Station', phone: '18001802727', rating: 4.1, address: 'Main Road', open: true },
    { name: 'Bharat Petroleum', phone: '1800224344', rating: 4.0, address: 'Ring Road', open: true },
    { name: '24hr Fuel Point', phone: '9876543211', rating: 3.8, address: 'Service Road', open: true },
  ],
  hospital: [
    { name: 'City General Hospital', phone: '108', rating: 4.4, address: 'Medical District', open: true },
    { name: 'Apollo Emergency Care', phone: '1066', rating: 4.7, address: 'Health City', open: true },
    { name: 'Community Health Hospital', phone: '104', rating: 4.0, address: 'Station Road', open: true },
    { name: '24hr Emergency Ward', phone: '108', rating: 4.5, address: 'Ring Road East', open: true },
  ],
  trauma: [
    { name: 'City Trauma Care Centre', phone: '102', rating: 4.6, address: 'Civil Lines', open: true },
    { name: 'Highway Trauma Unit', phone: '108', rating: 4.4, address: 'NH Service Road', open: true },
    { name: 'Advanced Trauma Centre', phone: '1066', rating: 4.8, address: 'Medical Hub', open: true },
    { name: 'Emergency Trauma Ward', phone: '102', rating: 4.3, address: 'District Hospital', open: false },
  ],
  police: [
    { name: 'Hennur Police Station', phone: '100', rating: null, address: 'Hennur Main Road', open: true },
    { name: 'City Police Station', phone: '100', rating: null, address: 'Civil Lines', open: true },
    { name: 'Highway Patrol Unit', phone: '103', rating: null, address: 'NH Checkpoint', open: true },
    { name: 'Traffic Police Booth', phone: '100', rating: null, address: 'Main Junction', open: true },
  ],
  atm: [
    { name: 'SBI ATM', phone: null, rating: null, address: 'Main Branch', open: true },
    { name: 'HDFC ATM', phone: null, rating: null, address: 'Mall Road', open: true },
    { name: 'ICICI ATM', phone: null, rating: null, address: 'Market Complex', open: true },
    { name: 'Axis Bank ATM', phone: null, rating: null, address: 'Metro Station', open: true },
  ],
  mechanic: [
    { name: 'RoadCare Auto Garage', phone: '9876543210', rating: 4.5, address: 'Main Road', open: true },
    { name: 'QuickFix Motors', phone: '9123456789', rating: 4.2, address: 'Service Lane', open: true },
    { name: 'Highway Tyre & Repair', phone: '9012345678', rating: 4.3, address: 'NH Service Road', open: true },
    { name: 'City Car Repair Workshop', phone: '9988776655', rating: 4.0, address: 'Industrial Area', open: true },
    { name: 'Premium Auto Care', phone: '9876501234', rating: 4.6, address: 'Sector 12', open: true },
    { name: '24x7 Roadside Garage', phone: '8899001122', rating: 3.9, address: 'Ring Road', open: true },
  ],
  towing: [
    { name: 'QuickTow Services', phone: '9876001122', rating: 4.3, address: 'Ring Road', open: true },
    { name: '24x7 Towing Services', phone: '9876001122', rating: 4.3, address: 'Outer Ring Road', open: true },
    { name: 'Highway Rescue Tow', phone: '9123400567', rating: 4.1, address: 'NH Exit 12', open: true },
    { name: 'Express Vehicle Recovery', phone: '9765432188', rating: 4.4, address: 'Industrial Zone', open: false },
  ],
  ev_charging: [
    { name: 'Tata Power EV Charge', phone: '18002122333', rating: 4.5, address: 'Mall Parking', open: true },
    { name: 'ChargeZone Fast Charger', phone: '18001234567', rating: 4.3, address: 'Tech Park', open: true },
    { name: 'BPCL EV Charging Hub', phone: '1800224344', rating: 4.2, address: 'Highway Plaza', open: true },
    { name: 'ElectroFill EV Station', phone: '9876511223', rating: 4.0, address: 'City Centre', open: true },
  ],
  pharmacy: [
    { name: 'Apollo Pharmacy', phone: '18605001088', rating: 4.5, address: 'Market Area', open: true },
    { name: 'MedPlus 24hr', phone: '18003003435', rating: 4.3, address: 'High Street', open: true },
    { name: 'City Medical Store', phone: '9876512345', rating: 4.0, address: 'Near Hospital', open: true },
    { name: 'HealthPlus Chemist', phone: '9123456700', rating: 4.2, address: 'Residential Block', open: false },
  ],
  safe_zone: [
    { name: 'Community Safe Zone — Metro Plaza', phone: '100', rating: null, address: 'Well-lit public area', open: true },
    { name: '24hr Hospital Lobby', phone: '108', rating: null, address: 'Medical District', open: true },
    { name: 'Police Help Desk', phone: '100', rating: null, address: 'Civil Lines', open: true },
    { name: 'Mall Security Point', phone: null, rating: null, address: 'City Centre Mall', open: true },
  ],
}

const CATEGORY_IDS = Object.keys(TEMPLATES)

export function normalizeMapCategoryId(categoryId) {
  if (!categoryId || categoryId === 'all') return categoryId
  if (categoryId === 'ev') return 'ev_charging'
  return categoryId
}

function categoryLabel(categoryId) {
  return MAP_CATEGORIES[categoryId]?.label || CATEGORY_LABELS[categoryId] || categoryId
}

function seededOffset(seed, index, axis) {
  const x = Math.sin(seed * 12.9898 + index * 78.233 + axis * 43.758) * 43758.5453
  return (x - Math.floor(x) - 0.5) * 0.035
}

function buildPlacesForCategory({ lat, lng, categoryId, seed, keyword = '' }) {
  const resolved = normalizeMapCategoryId(categoryId)
  const templates = TEMPLATES[resolved] || []
  const q = keyword.trim().toLowerCase()

  const places = templates.map((t, i) => {
    const plat = lat + seededOffset(seed, i + resolved.length, 1)
    const plng = lng + seededOffset(seed, i + resolved.length, 2)
    const dist = distanceKm(lat, lng, plat, plng)
    return {
      id: `${resolved}-${i}-${seed}`,
      name: t.name,
      address: `${t.address} · near you`,
      category: categoryLabel(resolved),
      categoryId: resolved,
      rating: t.rating,
      open: t.open ?? i % 4 !== 3,
      lat: plat,
      lng: plng,
      distanceKm: dist,
      distanceText: formatDistance(dist),
      phone: t.phone,
    }
  })

  if (!q) return places
  return places.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      p.address.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q)
  )
}

/**
 * Returns the single closest place for a category (or null).
 */
export function getNearestPlaceByCategory(location, categoryId) {
  const lat = location?.latitude
  const lng = location?.longitude
  if (lat == null || lng == null) return null

  const places = searchNearbyPlaces({ lat, lng, categoryId: normalizeMapCategoryId(categoryId) })
  return places[0] || null
}

/** Closest hospital or trauma centre (one result). */
export function getNearestHospitalOrTrauma(location) {
  const hospital = getNearestPlaceByCategory(location, 'hospital')
  const trauma = getNearestPlaceByCategory(location, 'trauma')
  if (!hospital) return trauma
  if (!trauma) return hospital
  return (hospital.distanceKm ?? 99) <= (trauma.distanceKm ?? 99) ? hospital : trauma
}

/**
 * Returns demo places near lat/lng for the given category (or all categories).
 */
export function searchNearbyPlaces({ lat, lng, categoryId = 'all', keyword = '' }) {
  const seed = Math.floor(lat * 1000) + Math.floor(lng * 1000)
  const resolved = normalizeMapCategoryId(categoryId)

  let places = []
  if (resolved === 'all') {
    places = CATEGORY_IDS.flatMap((id) =>
      buildPlacesForCategory({ lat, lng, categoryId: id, seed, keyword: '' })
    )
    const q = keyword.trim().toLowerCase()
    if (q) {
      places = places.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.address.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      )
    }
  } else {
    places = buildPlacesForCategory({ lat, lng, categoryId: resolved, seed, keyword })
  }

  places.sort((a, b) => (a.distanceKm ?? 99) - (b.distanceKm ?? 99))
  return places
}

export { TEMPLATES, CATEGORY_IDS }
