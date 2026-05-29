import { supabase } from './supabase'
import { isDemoUserId } from './demoSession'
import { distanceKm, formatDistance, DEFAULT_MAP_CENTER } from './places'
import { getReportMarkerStyle } from './mapMarkers'
import { withTimeout, FETCH_TIMEOUT_MS } from './fetchUtils'
import { writeWithSchemaRetry } from './supabaseWrite'

export const COMMUNITY_REPORTS_CHANGED = 'roadsos:community-reports-changed'

const LOCAL_KEY = 'roadsos_community_reports'

export const REPORT_TYPES = {
  road_block: { label: 'Road block' },
  accident: { label: 'Accident' },
  traffic_jam: { label: 'Traffic jam' },
  waterlogging: { label: 'Waterlogging' },
  unsafe_area: { label: 'Unsafe area' },
  broken_street_light: { label: 'Broken street light' },
  police_checkpoint: { label: 'Police checkpoint' },
  vehicle_breakdown: { label: 'Vehicle breakdown' },
}

export const REPORT_TYPE_IDS = Object.keys(REPORT_TYPES)

export function notifyCommunityReportsChanged() {
  window.dispatchEvent(new CustomEvent(COMMUNITY_REPORTS_CHANGED))
}

function localKey(userId) {
  return userId ? `${LOCAL_KEY}_${userId}` : LOCAL_KEY
}

export function getLocalReports(userId) {
  try {
    const raw = localStorage.getItem(localKey(userId))
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function saveLocalReport(userId, report) {
  const list = getLocalReports(userId)
  const entry = {
    id: report.id || `local-cr-${Date.now()}`,
    status: 'active',
    created_at: new Date().toISOString(),
    _local: true,
    ...report,
  }
  list.unshift(entry)
  localStorage.setItem(localKey(userId), JSON.stringify(list))
  return entry
}

export function reportTypeLabel(type) {
  return REPORT_TYPES[type]?.label || type?.replace(/_/g, ' ') || 'Report'
}

export function reportTypeMarkerStyle(type) {
  return getReportMarkerStyle(type)
}

export function enrichReport(report, userLat, userLng) {
  const type = report.report_type
  const lat = report.latitude
  const lng = report.longitude
  let distanceText = null
  let distanceKmVal = null

  if (lat != null && lng != null && userLat != null && userLng != null) {
    distanceKmVal = distanceKm(userLat, userLng, lat, lng)
    distanceText = formatDistance(distanceKmVal)
  }

  return {
    ...report,
    report_type: type,
    typeLabel: reportTypeLabel(type),
    markerStyle: reportTypeMarkerStyle(type),
    distanceText,
    distanceKm: distanceKmVal,
    lat,
    lng,
  }
}

function mergeReports(remote, local) {
  const seen = new Set()
  const merged = []
  for (const r of [...local, ...(remote || [])]) {
    const key = r.id || `${r.created_at}-${r.title}`
    if (seen.has(key)) continue
    seen.add(key)
    merged.push(r)
  }
  merged.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  return merged
}

export async function fetchCommunityReports(userId) {
  if (!userId || isDemoUserId(userId)) {
    return getLocalReports(userId)
  }

  const { data, error } = await withTimeout(
    supabase
      .from('community_reports')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50),
    FETCH_TIMEOUT_MS,
    'community_reports fetch'
  )
  if (error) throw error
  return mergeReports(data, getLocalReports(userId))
}

export function buildReportPayload({ userId, reportType, title, description, location }) {
  return {
    user_id: userId,
    report_type: reportType,
    title: title.trim(),
    description: description.trim(),
    latitude: location?.latitude ?? null,
    longitude: location?.longitude ?? null,
    status: 'active',
    created_at: new Date().toISOString(),
  }
}

export async function saveCommunityReport({ userId, reportType, title, description, location }) {
  const payload = buildReportPayload({ userId, reportType, title, description, location })

  if (!userId || isDemoUserId(userId)) {
    const saved = saveLocalReport(userId, payload)
    notifyCommunityReportsChanged()
    return saved
  }

  let data
  try {
    data = await withTimeout(
      writeWithSchemaRetry(
        (body) => supabase.from('community_reports').insert(body).select().single(),
        payload,
        { table: 'community_reports' }
      ),
      FETCH_TIMEOUT_MS,
      'community_reports insert'
    )
  } catch (error) {
    if (error?.code === 'PGRST204' || String(error?.message || '').includes('[PGRST204]')) {
      throw error
    }
    saveLocalReport(userId, payload)
    notifyCommunityReportsChanged()
    throw error
  }

  notifyCommunityReportsChanged()
  return data
}

export function getReportCoords(location) {
  if (location?.latitude != null && location?.longitude != null) {
    return { latitude: location.latitude, longitude: location.longitude }
  }
  return {
    latitude: DEFAULT_MAP_CENTER.latitude,
    longitude: DEFAULT_MAP_CENTER.longitude,
  }
}

export function filterNearbyReports(reports, userLat, userLng, maxKm = 25) {
  return reports.filter((r) => {
    if (r.latitude == null || r.longitude == null) return true
    if (userLat == null || userLng == null) return true
    return distanceKm(userLat, userLng, r.latitude, r.longitude) <= maxKm
  })
}
