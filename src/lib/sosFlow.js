import { shouldAlertTrustedContactsForSos } from './appSettings'
import {
  getNearestPlaceByCategory,
  getNearestHospitalOrTrauma,
} from './demoPlaces'
import { DEFAULT_MAP_CENTER } from './places'
import { phoneDigits } from './trustedContactsUtils'

export const EMERGENCY_LINES = {
  ambulance: '108',
  police: '100',
}

export const SOS_FLOW_PHASES = {
  GETTING_LOCATION: 'getting_location',
  LOCATION_CAPTURED: 'location_captured',
  SENDING: 'sending',
  CREATING: 'creating',
  ACTIVE: 'active',
  IDLE: 'idle',
}

const ETA_TABLE = {
  accident: { minor: [15, 20], moderate: [12, 18], critical: [8, 15] },
  medical: { minor: [15, 20], moderate: [10, 15], critical: [8, 12] },
  breakdown: { minor: [20, 30], moderate: [15, 25], critical: [12, 20] },
  flatTyre: { minor: [20, 30], moderate: [15, 25], critical: [12, 20] },
  fuel: { minor: [20, 30], moderate: [15, 25], critical: [12, 20] },
  other: { minor: [20, 30], moderate: [15, 25], critical: [10, 18] },
}

const SERVICE_GROUPS = {
  hospital: { label: 'Hospitals', categoryId: 'hospital' },
  trauma: { label: 'Trauma centres', categoryId: 'trauma' },
  police: { label: 'Police stations', categoryId: 'police' },
  petrol: { label: 'Petrol pumps', categoryId: 'petrol' },
  mechanic: { label: 'Mechanics', categoryId: 'mechanic' },
  towing: { label: 'Towing services', categoryId: 'towing' },
  ev: { label: 'EV charging', categoryId: 'ev' },
  pharmacy: { label: 'Pharmacies', categoryId: 'pharmacy' },
}

export function normalizeSosType(emergencyType) {
  const t = String(emergencyType || '').toLowerCase()
  if (t.includes('accident')) return 'accident'
  if (t.includes('medical')) return 'medical'
  if (t.includes('breakdown')) return 'breakdown'
  if (t.includes('flat')) return 'flatTyre'
  if (t.includes('fuel')) return 'fuel'
  return 'other'
}

export function normalizeSeverity(severity) {
  const s = String(severity || 'moderate').toLowerCase()
  if (s === 'minor' || s === 'moderate' || s === 'critical') return s
  return 'moderate'
}

export function shouldAutoAlertTrustedContacts(emergencyType, severity, profile, opts) {
  return shouldAlertTrustedContactsForSos(emergencyType, severity, profile, opts)
}

export function computeSosEta(emergencyType, severity) {
  const type = normalizeSosType(emergencyType)
  const sev = normalizeSeverity(severity)
  const range = ETA_TABLE[type]?.[sev] || ETA_TABLE.other.moderate
  const [min, max] = range

  const etaLabel =
    min === max ? `${min} minutes` : `${min}–${max} minutes`

  return {
    etaMinutesMin: min,
    etaMinutesMax: max,
    etaMinutes: max,
    etaLabel: `Help expected in ${etaLabel}`,
    responseTimeLabel: etaLabel,
  }
}

export function getFlowActions(emergencyType, severity, profile, opts) {
  const type = normalizeSosType(emergencyType)
  const sev = normalizeSeverity(severity)
  const alert = shouldAutoAlertTrustedContacts(emergencyType, severity, profile, opts)

  const actions = []

  if (type === 'accident') {
    if (alert) actions.push('Trusted contacts alerted')
    actions.push('Nearby hospital identified')
    if (sev !== 'minor') actions.push('Nearby police station identified')
    if (sev === 'critical') {
      actions.push('Ambulance assistance requested')
      actions.push('High-priority assistance coordination started')
    }
    return actions
  }

  if (type === 'medical') {
    if (alert) actions.push('Trusted contacts alerted')
    actions.push('Nearby hospital identified')
    if (sev !== 'minor') actions.push('Ambulance assistance requested')
    if (sev === 'critical') {
      actions.push('Medical ID shared')
      actions.push('High-priority assistance coordination started')
    }
    return actions
  }

  if (type === 'breakdown') {
    actions.push('Nearby mechanic identified')
    if (sev === 'moderate') actions.push('Towing assistance available')
    if (sev === 'critical') {
      actions.push('Towing assistance requested')
      actions.push('Roadside assistance requested')
    }
    return actions
  }

  if (type === 'flatTyre') {
    actions.push('Nearby tyre repair identified')
    if (sev !== 'minor') actions.push('Nearby mechanic identified')
    if (sev === 'critical') actions.push('Towing assistance requested')
    return actions
  }

  if (type === 'fuel') {
    actions.push('Nearby petrol pump identified')
    if (sev !== 'minor') actions.push('Fuel delivery assistance requested')
    if (sev === 'critical') actions.push('Towing assistance available')
    return actions
  }

  actions.push('General assistance request created')
  if (sev === 'moderate') actions.push('Nearby safe zone suggested')
  if (sev === 'critical') {
    if (alert) actions.push('Trusted contacts alerted')
    actions.push('Nearby police station identified')
  }
  return actions
}

export function getServiceGroupKeys(emergencyType, severity) {
  return getSosServiceCategoryIds(emergencyType, severity)
}

/** Category IDs used for SOS nearest-service lookup (one place each). */
export function getSosServiceCategoryIds(emergencyType, severity) {
  const type = normalizeSosType(emergencyType)
  const sev = normalizeSeverity(severity)

  if (type === 'accident') {
    return ['hospital_trauma', 'police', 'towing']
  }
  if (type === 'medical') {
    return sev === 'minor' ? ['hospital_trauma'] : ['hospital_trauma', 'ambulance']
  }
  if (type === 'breakdown') {
    const ids = ['mechanic', 'towing']
    return ids
  }
  if (type === 'flatTyre') {
    const ids = ['mechanic']
    if (sev === 'critical') ids.push('towing')
    return ids
  }
  if (type === 'fuel') {
    const ids = ['petrol', 'fuel_assist']
    if (sev === 'critical') ids.push('towing')
    return ids
  }
  const ids = ['safe_zone']
  if (sev === 'critical') ids.push('police')
  return ids
}

function virtualService(serviceLabel, phone, name) {
  if (!phone) return null
  return {
    serviceLabel,
    place: {
      name: name || serviceLabel,
      phone,
      distanceText: null,
      lat: null,
      lng: null,
      virtual: true,
    },
  }
}

function placeService(serviceLabel, place) {
  if (!place) return null
  return { serviceLabel, place }
}

/**
 * One nearest place per required SOS service type.
 * @returns {Array<{ serviceLabel: string, place: object }>}
 */
export function fetchSosNearestServices(emergencyType, severity, location, profile) {
  const type = normalizeSosType(emergencyType)
  const sev = normalizeSeverity(severity)
  const services = []

  const push = (entry) => {
    if (entry) services.push(entry)
  }

  if (type === 'accident') {
    push(placeService('Nearest hospital', getNearestHospitalOrTrauma(location)))
    push(placeService('Nearest police station', getNearestPlaceByCategory(location, 'police')))
    push(placeService('Nearest towing service', getNearestPlaceByCategory(location, 'towing')))
    return services
  }

  if (type === 'medical') {
    push(placeService('Nearest hospital', getNearestHospitalOrTrauma(location)))
    if (sev !== 'minor') {
      push(virtualService('Ambulance assistance', EMERGENCY_LINES.ambulance, 'National Ambulance'))
    }
    return services
  }

  if (type === 'breakdown') {
    push(placeService('Nearest mechanic', getNearestPlaceByCategory(location, 'mechanic')))
    push(placeService('Nearest towing service', getNearestPlaceByCategory(location, 'towing')))
    const roadside = phoneDigits(profile?.roadside_assistance_number)
    if (roadside) {
      push(virtualService('Roadside assistance', roadside, 'Roadside assistance'))
    }
    return services
  }

  if (type === 'flatTyre') {
    push(
      placeService(
        'Nearest tyre repair',
        getNearestPlaceByCategory(location, 'mechanic')
      )
    )
    if (sev === 'critical') {
      push(placeService('Nearest towing service', getNearestPlaceByCategory(location, 'towing')))
    }
    return services
  }

  if (type === 'fuel') {
    push(placeService('Nearest petrol pump', getNearestPlaceByCategory(location, 'petrol')))
    const fuelLine = phoneDigits(profile?.roadside_assistance_number) || phoneDigits(profile?.claim_helpline)
    push(virtualService('Fuel delivery assistance', fuelLine, 'Fuel delivery assistance'))
    if (sev === 'critical') {
      push(placeService('Nearest towing service', getNearestPlaceByCategory(location, 'towing')))
    }
    return services
  }

  push(placeService('Nearest safe zone', getNearestPlaceByCategory(location, 'safe_zone')))
  if (sev === 'critical') {
    push(placeService('Nearest police station', getNearestPlaceByCategory(location, 'police')))
  }
  return services
}

/** @deprecated use fetchSosNearestServices */
export function fetchNearbyServices(location, groupKeys) {
  const result = {}
  for (const key of groupKeys) {
    if (key === 'hospital_trauma') {
      const place = getNearestHospitalOrTrauma(location)
      if (place) result[key] = [place]
      continue
    }
    const cat = key === 'fuel_assist' ? null : key
    if (!cat) continue
    const place = getNearestPlaceByCategory(location, cat)
    if (place) result[key] = [place]
  }
  return result
}

/** @deprecated use fetchSosNearestServices */
export function fetchAllNearbyServices(location) {
  return fetchNearbyServices(location, Object.keys(SERVICE_GROUPS), 1)
}

export function phaseStatusLabel(phase) {
  switch (phase) {
    case SOS_FLOW_PHASES.GETTING_LOCATION:
      return 'Getting location...'
    case SOS_FLOW_PHASES.LOCATION_CAPTURED:
      return 'Location captured'
    case SOS_FLOW_PHASES.SENDING:
      return 'Sending SOS...'
    case SOS_FLOW_PHASES.CREATING:
      return 'Creating assistance request...'
    case SOS_FLOW_PHASES.ACTIVE:
      return 'SOS Active'
    default:
      return 'Tap to Send'
  }
}

/** @deprecated use normalizeSosType + critical check */
export function isCriticalEscalation(emergencyType, severity) {
  const type = normalizeSosType(emergencyType)
  const sev = normalizeSeverity(severity)
  return sev === 'critical' && (type === 'medical' || type === 'accident')
}

export function getNearestEmergencyHospitals(location, limit = 1) {
  const nearest = getNearestHospitalOrTrauma(location)
  return nearest ? [nearest].slice(0, limit) : []
}
