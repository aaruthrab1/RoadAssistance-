export const APP_SETTINGS_KEY = 'roadsos_app_settings'

function normalizeSosType(emergencyType) {
  const t = String(emergencyType || '').toLowerCase()
  if (t.includes('accident')) return 'accident'
  if (t.includes('medical')) return 'medical'
  if (t.includes('breakdown')) return 'breakdown'
  if (t.includes('flat')) return 'flatTyre'
  if (t.includes('fuel')) return 'fuel'
  return 'other'
}

function normalizeSeverity(severity) {
  const s = String(severity || 'moderate').toLowerCase()
  if (s === 'minor' || s === 'moderate' || s === 'critical') return s
  return 'moderate'
}

export const LOCATION_MODES = {
  LIVE_ONLY: 'live_only',
  LIVE_WITH_FALLBACK: 'live_with_fallback',
}

export const DEFAULT_APP_SETTINGS = {
  locationMode: LOCATION_MODES.LIVE_WITH_FALLBACK,
  emergencyAlertAutoAccidentMedical: true,
  emergencyAlertAskBeforeOther: true,
  notifications: {
    sosUpdates: true,
    weatherSafety: true,
    communityRoad: true,
  },
}

function mergeSettings(partial) {
  const base = getAppSettings()
  return {
    ...base,
    ...partial,
    notifications: {
      ...base.notifications,
      ...(partial?.notifications || {}),
    },
  }
}

export function getAppSettings() {
  try {
    const raw = localStorage.getItem(APP_SETTINGS_KEY)
    if (!raw) return { ...DEFAULT_APP_SETTINGS, notifications: { ...DEFAULT_APP_SETTINGS.notifications } }
    const parsed = JSON.parse(raw)
    return mergeSettings(parsed)
  } catch {
    return { ...DEFAULT_APP_SETTINGS, notifications: { ...DEFAULT_APP_SETTINGS.notifications } }
  }
}

export function setAppSettings(partial) {
  const next = mergeSettings(partial)
  try {
    localStorage.setItem(APP_SETTINGS_KEY, JSON.stringify(next))
    window.dispatchEvent(new CustomEvent('roadsos:app-settings-changed', { detail: next }))
  } catch {
    /* ignore quota */
  }
  return next
}

export function shouldUseLastKnownFallback() {
  return getAppSettings().locationMode === LOCATION_MODES.LIVE_WITH_FALLBACK
}

/** Types that may auto-alert when not using "ask before" for other types */
function wouldAutoAlertOtherType(type, sev) {
  if (type === 'breakdown' || type === 'flatTyre' || type === 'fuel') return false
  if (type === 'other') return sev === 'critical'
  return false
}

/**
 * Whether trusted contacts should be alerted for this SOS.
 * @param {object} [opts]
 * @param {boolean} [opts.userConfirmedOther] — set when user confirmed for non accident/medical types
 */
export function shouldAlertTrustedContactsForSos(emergencyType, severity, profile, opts = {}) {
  if (profile?.allow_emergency_alert === false) return false

  const settings = getAppSettings()
  const type = normalizeSosType(emergencyType)
  const sev = normalizeSeverity(severity)

  if (type === 'accident' || type === 'medical') {
    return settings.emergencyAlertAutoAccidentMedical !== false
  }

  if (!wouldAutoAlertOtherType(type, sev)) return false

  if (settings.emergencyAlertAskBeforeOther) {
    return opts.userConfirmedOther === true
  }

  return true
}

export function needsAlertConfirmationForSos(emergencyType, severity, profile) {
  if (profile?.allow_emergency_alert === false) return false
  const settings = getAppSettings()
  if (!settings.emergencyAlertAskBeforeOther) return false

  const type = normalizeSosType(emergencyType)
  const sev = normalizeSeverity(severity)
  if (type === 'accident' || type === 'medical') return false
  return wouldAutoAlertOtherType(type, sev)
}

export function isNotificationEnabled(key) {
  return getAppSettings().notifications?.[key] !== false
}
