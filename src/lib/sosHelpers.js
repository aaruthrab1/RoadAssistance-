import { getWhatsAppUrl } from './places'
import { computeSosEta, LOCATION_STATUS } from './sosEta'
import { shouldAutoAlertTrustedContacts } from './sosFlow'
import {
  resolveTrustedContacts,
  primaryContactPhone,
  sortContactsForAlert,
  phoneDigits,
  primaryContactSummary,
  contactFullName,
} from './trustedContactsUtils'

export { resolveTrustedContacts, primaryContactPhone, sortContactsForAlert }

/** Primary trusted contact first, then others, then profile fallback contact */
export async function resolveEmergencyPhone(userId, profile) {
  if (!userId) return null
  try {
    const contacts = await resolveTrustedContacts(userId, profile)
    const fromContacts = primaryContactPhone(contacts)
    if (fromContacts) return fromContacts
    return phoneDigits(profile?.emergency_contact_phone)
  } catch {
    return phoneDigits(profile?.emergency_contact_phone)
  }
}

/** Prepare alert message — does not auto-send; caller opens Call / WhatsApp */
export function prepareTrustedContactAlert(contacts, shareText) {
  const sorted = sortContactsForAlert(contacts)
  return sorted
    .filter((contact) => phoneDigits(contact.phone))
    .map((contact) => ({
      contact,
      phone: phoneDigits(contact.phone),
      shareText,
    }))
}

/** Record in-app SOS alert to trusted contacts — does not open WhatsApp or external apps */
export function recordTrustedContactsAlert(contacts) {
  const sorted = sortContactsForAlert(contacts).filter((contact) => phoneDigits(contact.phone))
  return {
    count: sorted.length,
    alertedContacts: sorted.map((contact) => ({
      contact,
      fullName: contactFullName(contact),
      relationship: contact.relationship || 'Contact',
      isPrimary: !!contact.is_primary,
    })),
    primary: primaryContactSummary(contacts),
  }
}

/** @deprecated Opens WhatsApp — use recordTrustedContactsAlert for SOS */
export function alertTrustedCircle(contacts, shareText) {
  const prepared = prepareTrustedContactAlert(contacts, shareText)
  prepared.forEach(({ phone, shareText: text }, index) => {
    window.setTimeout(() => {
      window.open(getWhatsAppUrl(phone, text), '_blank', 'noopener,noreferrer')
    }, index * 400)
  })
  return prepared.length
}

export function buildSosPayload({
  userId,
  emergencyType,
  severity,
  note,
  location,
  locationStatus = LOCATION_STATUS.NONE,
  trustedContactsAlerted = 0,
}) {
  const eta = computeSosEta(emergencyType, severity)
  return {
    user_id: userId,
    emergency_type: emergencyType,
    severity: severity.toLowerCase(),
    note: note?.trim() || null,
    latitude: location?.latitude ?? null,
    longitude: location?.longitude ?? null,
    status: 'active',
    created_at: new Date().toISOString(),
    eta_minutes: eta.etaMinutes,
    eta_label: eta.etaLabel,
    location_status: locationStatus,
    trusted_contacts_alerted: trustedContactsAlerted,
  }
}

export function buildMedicalIdSnippet(profile) {
  if (!profile) return ''
  const parts = []
  if (profile.blood_group) parts.push(`Blood group: ${profile.blood_group}`)
  if (profile.allergies) parts.push(`Allergies: ${profile.allergies}`)
  if (profile.medical_conditions) parts.push(`Conditions: ${profile.medical_conditions}`)
  if (profile.current_medication) parts.push(`Medication: ${profile.current_medication}`)
  return parts.length ? `\nMedical ID:\n${parts.join('\n')}` : ''
}

export function buildSosShareText({
  profile,
  contacts,
  emergencyType,
  severity,
  note,
  location,
  includeMedicalId = false,
}) {
  const userFirst =
    profile?.full_name?.trim()?.split(/\s+/)[0] || profile?.full_name?.trim() || 'A RoadSOS user'
  const primary = primaryContactSummary(contacts)

  let text = `${userFirst} has triggered an SOS.`
  if (primary?.fullName) {
    text += `\nPrimary Contact: ${primary.fullName} (${primary.relationship})`
  }
  text += `\n\nType: ${emergencyType}\nSeverity: ${severity}`
  text += `\nTime: ${new Date().toLocaleString()}`
  if (note?.trim()) text += `\nNote: ${note.trim()}`
  if (includeMedicalId) text += buildMedicalIdSnippet(profile)
  if (location?.latitude != null && location?.longitude != null) {
    text += `\nLocation: https://www.google.com/maps?q=${location.latitude},${location.longitude}`
  }
  return text.trim()
}

export function shouldAlertTrustedContacts(emergencyType, severity, profile, opts) {
  return shouldAutoAlertTrustedContacts(emergencyType, severity, profile, opts)
}
