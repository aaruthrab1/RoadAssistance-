import { hasMedicalInfo } from './medicalUtils'
import { getLastKnownLocation } from './sosStorage'

const CACHE_KEY = 'roadsos_emergency_cache'

function readRaw() {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function pickProfileFields(profile) {
  if (!profile) return null
  return {
    full_name: profile.full_name || null,
    phone: profile.phone || null,
    email: profile.email || null,
    blood_group: profile.blood_group || null,
    allergies: profile.allergies || null,
    medical_conditions: profile.medical_conditions || null,
    current_medication: profile.current_medication || null,
    emergency_contact_first_name: profile.emergency_contact_first_name || null,
    emergency_contact_last_name: profile.emergency_contact_last_name || null,
    emergency_contact_phone: profile.emergency_contact_phone || null,
    emergency_contact_relation: profile.emergency_contact_relation || null,
  }
}

export function pickInsuranceFields(profile) {
  if (!profile) return null
  return {
    insurance_provider: profile.insurance_provider || null,
    policy_number: profile.policy_number || null,
    insurance_expiry_date: profile.insurance_expiry_date || null,
    claim_helpline: profile.claim_helpline || null,
    roadside_assistance_number: profile.roadside_assistance_number || null,
  }
}

function pickDocumentMeta(doc) {
  if (!doc) return null
  return {
    id: doc.id,
    name: doc.name || 'Document',
    doc_type: doc.doc_type || doc.type || null,
    created_at: doc.created_at || null,
    file_url: doc.file_url || null,
    file_path: doc.file_path || null,
  }
}

function pickTrustedContact(contact) {
  if (!contact) return null
  return {
    id: contact.id,
    first_name: contact.first_name || '',
    last_name: contact.last_name || '',
    name: contact.name || '',
    phone: contact.phone || '',
    relationship: contact.relationship || '',
    is_primary: Boolean(contact.is_primary),
  }
}

export function saveEmergencyCache(data) {
  if (!data || typeof data !== 'object') return null
  const existing = readRaw() || {}
  const next = {
    ...existing,
    savedAt: new Date().toISOString(),
  }

  if (data.userId) next.userId = data.userId
  if (data.profile !== undefined) next.profile = data.profile ? pickProfileFields(data.profile) : null
  if (data.medical !== undefined) next.medical = data.medical
  if (data.trustedContacts !== undefined) {
    next.trustedContacts = (data.trustedContacts || []).map(pickTrustedContact).filter(Boolean)
  }
  if (data.documents !== undefined) {
    next.documents = (data.documents || []).map(pickDocumentMeta).filter(Boolean)
  }
  if (data.insurance !== undefined) next.insurance = data.insurance
  if (data.lastKnownLocation !== undefined) next.lastKnownLocation = data.lastKnownLocation

  const location = getLastKnownLocation()
  if (location?.latitude != null) next.lastKnownLocation = location

  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(next))
  } catch {
    /* quota */
  }
  return next
}

export function getEmergencyCache() {
  return readRaw()
}

export function clearEmergencyCache() {
  try {
    localStorage.removeItem(CACHE_KEY)
  } catch {
    /* ignore */
  }
}

export function hasEmergencyCache(userId) {
  const cache = getEmergencyCache()
  if (!cache) return false
  if (userId && cache.userId && cache.userId !== userId) return false

  const hasProfile =
    cache.profile &&
    Object.values(cache.profile).some((v) => v != null && String(v).trim() !== '')
  const hasMedical = hasMedicalInfo(cache.medical)
  const hasContacts = Array.isArray(cache.trustedContacts) && cache.trustedContacts.length > 0
  const hasDocs = Array.isArray(cache.documents) && cache.documents.length > 0
  const hasInsurance =
    cache.insurance &&
    Object.values(cache.insurance).some((v) => v != null && String(v).trim() !== '')
  const hasLocation =
    cache.lastKnownLocation?.latitude != null && cache.lastKnownLocation?.longitude != null

  return hasProfile || hasMedical || hasContacts || hasDocs || hasInsurance || hasLocation
}

/** Merge partial updates after a successful Supabase load */
export function patchEmergencyCache(partial) {
  return saveEmergencyCache(partial)
}

export function cacheProfileSnapshot(profile, userId) {
  return patchEmergencyCache({
    userId,
    profile,
    insurance: pickInsuranceFields(profile),
  })
}

export function cacheMedicalSnapshot(medical, userId) {
  return patchEmergencyCache({ userId, medical })
}

export function cacheTrustedContactsSnapshot(contacts, userId) {
  return patchEmergencyCache({ userId, trustedContacts: contacts })
}

export function cacheDocumentsSnapshot(documents, userId) {
  return patchEmergencyCache({ userId, documents })
}

export function cacheLastKnownLocationSnapshot() {
  const location = getLastKnownLocation()
  if (!location) return null
  return patchEmergencyCache({ lastKnownLocation: location })
}
