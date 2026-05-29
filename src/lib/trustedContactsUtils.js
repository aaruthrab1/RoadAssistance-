import { supabase } from './supabase'
import { isDemoUserId } from './demoSession'
import { withTimeout, FETCH_TIMEOUT_MS } from './fetchUtils'
import { writeWithSchemaRetry } from './supabaseWrite'

export const DEMO_TRUSTED_KEY = 'roadsos_trusted_contacts'
export const TRUSTED_CONTACTS_CHANGED = 'roadsos:trusted-contacts-changed'

export function phoneDigits(phone) {
  if (!phone) return null
  const digits = String(phone).replace(/\D/g, '').slice(-10)
  return digits.length >= 10 ? digits : null
}

export function notifyTrustedContactsChanged() {
  window.dispatchEvent(new CustomEvent(TRUSTED_CONTACTS_CHANGED))
}

export function loadDemoTrustedContacts(userId) {
  if (!userId) return []
  try {
    const list = JSON.parse(localStorage.getItem(`${DEMO_TRUSTED_KEY}_${userId}`) || '[]')
    return list.map(normalizeTrustedContact)
  } catch {
    return []
  }
}

export function saveDemoTrustedContacts(userId, list) {
  localStorage.setItem(`${DEMO_TRUSTED_KEY}_${userId}`, JSON.stringify(list))
}

/** Split legacy single "name" into first / last (first word → first_name, rest → last_name). */
export function splitLegacyName(name) {
  const trimmed = String(name || '').trim()
  if (!trimmed) return { first_name: '', last_name: '' }
  const parts = trimmed.split(/\s+/).filter(Boolean)
  if (parts.length === 1) return { first_name: parts[0], last_name: '' }
  return { first_name: parts[0], last_name: parts.slice(1).join(' ') }
}

export function contactFullName(contact) {
  if (!contact) return ''
  const first = contact.first_name?.trim() || ''
  const last = contact.last_name?.trim() || ''
  const combined = [first, last].filter(Boolean).join(' ')
  if (combined) return combined
  return contact.name?.trim() || ''
}

export function contactInitials(contact) {
  const full = contactFullName(contact)
  if (!full) return '?'
  const parts = full.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  }
  return full.slice(0, 2).toUpperCase()
}

/** Display: +91 98765 43210 */
export function formatPhoneDisplay(phone) {
  const d = phoneDigits(phone)
  if (!d) return ''
  if (d.length === 10) return `+91 ${d.slice(0, 5)} ${d.slice(5)}`
  return `+91 ${d}`
}

export function normalizeTrustedContact(row) {
  if (!row) return row
  let first_name = row.first_name?.trim() || ''
  let last_name = row.last_name?.trim() || ''
  if (!first_name && row.name?.trim()) {
    const split = splitLegacyName(row.name)
    first_name = split.first_name
    last_name = split.last_name
  }
  return {
    ...row,
    first_name,
    last_name,
    name: contactFullName({ first_name, last_name, name: row.name }),
  }
}

export function parseProfileEmergencyNames(profile) {
  let first_name = profile?.emergency_contact_first_name?.trim() || ''
  let last_name = profile?.emergency_contact_last_name?.trim() || ''
  if (!first_name && profile?.emergency_contact_name?.trim()) {
    const split = splitLegacyName(profile.emergency_contact_name)
    first_name = split.first_name
    last_name = split.last_name
  }
  return { first_name, last_name }
}

export function hasProfileEmergencyContact(profile) {
  if (!profile) return false
  const phone = phoneDigits(profile.emergency_contact_phone)
  const { first_name } = parseProfileEmergencyNames(profile)
  return !!(phone && first_name)
}

export function buildTrustedContactPayload({ first_name, last_name, phone, relationship, is_primary }) {
  return {
    first_name: first_name?.trim() || null,
    last_name: last_name?.trim() || null,
    phone: phoneDigits(phone),
    relationship: relationship?.trim() || 'Emergency',
    is_primary: !!is_primary,
  }
}

/** Synthetic contact from profiles emergency fields */
export function profileEmergencyContact(profile) {
  if (!profile) return null
  const phone = phoneDigits(profile.emergency_contact_phone)
  const { first_name, last_name } = parseProfileEmergencyNames(profile)
  if (!first_name || !phone) return null
  return normalizeTrustedContact({
    id: 'profile-emergency-fallback',
    user_id: profile.id,
    first_name,
    last_name,
    phone,
    relationship: profile.emergency_contact_relation?.trim() || 'Emergency',
    is_primary: true,
    _fromProfile: true,
  })
}

/** Append profile emergency contact when trusted_contacts is empty */
export function mergeContactsWithProfileFallback(contacts, profile) {
  const list = (Array.isArray(contacts) ? contacts : []).map(normalizeTrustedContact)
  if (list.length > 0) return list
  const fallback = profileEmergencyContact(profile)
  return fallback ? [fallback] : []
}

export async function fetchTrustedContacts(userId, profile = null) {
  if (!userId) return []

  if (isDemoUserId(userId)) {
    const demo = loadDemoTrustedContacts(userId)
    return mergeContactsWithProfileFallback(demo, profile)
  }

  const { data, error } = await withTimeout(
    supabase
      .from('trusted_contacts')
      .select('*')
      .eq('user_id', userId)
      .order('is_primary', { ascending: false })
      .order('created_at', { ascending: true }),
    FETCH_TIMEOUT_MS,
    'trusted_contacts fetch'
  )
  if (error) throw error
  const normalized = (data || []).map(normalizeTrustedContact)
  return mergeContactsWithProfileFallback(normalized, profile)
}

export async function fetchProfileForTrustedFallback(userId) {
  const { data, error } = await withTimeout(
    supabase
      .from('profiles')
      .select(
        'id, emergency_contact_first_name, emergency_contact_last_name, emergency_contact_name, emergency_contact_phone, emergency_contact_relation'
      )
      .eq('id', userId)
      .maybeSingle(),
    FETCH_TIMEOUT_MS,
    'profiles emergency fetch'
  )
  if (error) throw error
  return data
}

export async function insertTrustedContact(userId, payload) {
  const body = buildTrustedContactPayload(payload)

  if (payload.is_primary) {
    const { error: clearError } = await withTimeout(
      supabase.from('trusted_contacts').update({ is_primary: false }).eq('user_id', userId),
      FETCH_TIMEOUT_MS,
      'trusted_contacts clear primary'
    )
    if (clearError) throw clearError
  }

  const data = await withTimeout(
    writeWithSchemaRetry(
      (row) => supabase.from('trusted_contacts').insert({ user_id: userId, ...row }).select().single(),
      body,
      { table: 'trusted_contacts' }
    ),
    FETCH_TIMEOUT_MS,
    'trusted_contacts insert'
  )
  return normalizeTrustedContact(data)
}

export async function deleteTrustedContact(id) {
  const { error } = await withTimeout(
    supabase.from('trusted_contacts').delete().eq('id', id),
    FETCH_TIMEOUT_MS,
    'trusted_contacts delete'
  )
  if (error) throw error
}

export function sortContactsForAlert(contacts) {
  return [...contacts].map(normalizeTrustedContact).sort((a, b) => {
    if (a.is_primary && !b.is_primary) return -1
    if (!a.is_primary && b.is_primary) return 1
    return 0
  })
}

/** All contacts for SOS alert — trusted_contacts first, profile fallback if empty */
export async function resolveTrustedContacts(userId, profile) {
  let profileData = profile
  if (!isDemoUserId(userId) && userId && !hasProfileEmergencyContact(profile)) {
    try {
      profileData = (await fetchProfileForTrustedFallback(userId)) || profile
    } catch {
      profileData = profile
    }
  }
  const contacts = await fetchTrustedContacts(userId, profileData)
  return sortContactsForAlert(contacts)
}

export function primaryContactPhone(contacts) {
  const sorted = sortContactsForAlert(contacts)
  return phoneDigits(sorted[0]?.phone)
}

export function primaryContactSummary(contacts) {
  const primary = sortContactsForAlert(contacts)[0]
  if (!primary) return null
  return {
    fullName: contactFullName(primary),
    relationship: primary.relationship || 'Contact',
  }
}
