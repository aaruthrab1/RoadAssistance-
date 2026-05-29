/** @deprecated Import from sosFlow.js */
export {
  computeSosEta,
  normalizeSosType,
  normalizeSeverity,
} from './sosFlow'

export const LOCATION_STATUS = {
  CAPTURED: 'captured',
  LAST_KNOWN: 'last_known',
  NONE: 'none',
}

export function locationStatusLabel(status) {
  switch (status) {
    case LOCATION_STATUS.CAPTURED:
      return 'Location captured'
    case LOCATION_STATUS.LAST_KNOWN:
      return 'Using last known location.'
    case LOCATION_STATUS.NONE:
      return 'Location unavailable'
    default:
      return 'Location unknown'
  }
}
