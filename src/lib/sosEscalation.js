/** @deprecated Import from sosFlow.js */
export {
  EMERGENCY_LINES,
  isCriticalEscalation,
  getNearestEmergencyHospitals,
} from './sosFlow'

export function getEscalationKind(emergencyType) {
  const type = String(emergencyType || '').toLowerCase()
  if (type.includes('medical')) return 'medical'
  if (type.includes('accident')) return 'accident'
  return null
}

export function getEscalationRecommendation(kind) {
  if (kind === 'medical') {
    return {
      headline: 'Nearest emergency services available',
      ambulanceLabel: 'Ambulance assistance requested',
      policeLabel: null,
    }
  }
  if (kind === 'accident') {
    return {
      headline: 'Nearest emergency services available',
      ambulanceLabel: 'Ambulance assistance requested',
      policeLabel: 'Police assistance requested',
    }
  }
  return null
}
