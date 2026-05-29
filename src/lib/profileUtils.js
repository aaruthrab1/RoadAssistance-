const PROFILE_FIELDS = [
  { key: 'full_name', label: 'Full name' },
  { key: 'phone', label: 'Phone' },
  { key: 'email', label: 'Email' },
  { key: 'blood_group', label: 'Blood group' },
  { key: 'gender', label: 'Gender' },
  { key: 'date_of_birth', label: 'Date of birth' },
  { key: 'emergency_contact_first_name', label: 'Emergency contact first name' },
  { key: 'emergency_contact_phone', label: 'Emergency phone' },
  { key: 'vehicle_type', label: 'Vehicle type' },
  { key: 'vehicle_model', label: 'Vehicle model' },
  { key: 'vehicle_number', label: 'Vehicle number' },
  { key: 'insurance_provider', label: 'Insurance' },
  { key: 'policy_number', label: 'Policy number' },
]

const PROFILE_COMPLETE_KEY = 'roadsos_profile_complete'

export function setLocalProfileComplete(userId, complete) {
  if (!userId || typeof localStorage === 'undefined') return
  if (complete) localStorage.setItem(`${PROFILE_COMPLETE_KEY}_${userId}`, 'true')
  else localStorage.removeItem(`${PROFILE_COMPLETE_KEY}_${userId}`)
}

export function isLocalProfileComplete(userId) {
  if (!userId || typeof localStorage === 'undefined') return false
  return localStorage.getItem(`${PROFILE_COMPLETE_KEY}_${userId}`) === 'true'
}

export function isProfileComplete(profile, userId) {
  if (profile?.profile_completed === true || profile?.setup_complete === true) return true
  if (userId && isLocalProfileComplete(userId)) return true
  return false
}

export function getProfileCompletion(profile) {
  if (!profile) {
    return { percent: 0, missing: PROFILE_FIELDS.map((f) => f.label), missingKeys: [], isComplete: false }
  }
  const missingKeys = PROFILE_FIELDS.filter((f) => {
    if (profile.has_vehicle === false && ['vehicle_type', 'vehicle_model', 'vehicle_number', 'insurance_provider', 'policy_number'].includes(f.key)) {
      return false
    }
    const v = profile[f.key]
    return v == null || String(v).trim() === ''
  }).map((f) => f.key)
  const relevant = PROFILE_FIELDS.filter(
    (f) =>
      profile.has_vehicle !== false ||
      !['vehicle_type', 'vehicle_model', 'vehicle_number', 'insurance_provider', 'policy_number'].includes(f.key)
  )
  const filled = relevant.length - missingKeys.length
  const percent = relevant.length ? Math.round((filled / relevant.length) * 100) : 0
  const missing = PROFILE_FIELDS.filter((f) => missingKeys.includes(f.key)).map((f) => f.label)
  return { percent, missing, missingKeys, isComplete: percent >= 80 }
}

export function getEmergencyReadiness(profile, docCount = 0, contactCount = 0) {
  let score = 0
  if (profile?.full_name) score += 12
  if (profile?.phone) score += 10
  if (profile?.blood_group) score += 12
  if (profile?.emergency_contact_phone) score += 18
  if (profile?.has_vehicle !== false && profile?.vehicle_type) score += 10
  if (profile?.has_vehicle !== false && profile?.vehicle_number) score += 8
  if (docCount > 0) score += 10
  if (contactCount > 0) score += 10
  return Math.min(100, score)
}

export const EMPTY_PROFILE = {
  full_name: '',
  phone: '',
  email: '',
  date_of_birth: '',
  gender: '',
  blood_group: 'O+',
  home_city: '',
  emergency_contact_first_name: '',
  emergency_contact_last_name: '',
  emergency_contact_phone: '',
  emergency_contact_relation: '',
  medical_conditions: '',
  allergies: '',
  current_medication: '',
  has_vehicle: null,
  vehicle_type: '',
  vehicle_model: '',
  vehicle_number: '',
  fuel_type: '',
  insurance_provider: '',
  policy_number: '',
  insurance_expiry_date: '',
  claim_helpline: '',
  roadside_assistance_number: '',
  allow_location_sharing: true,
  allow_emergency_alert: true,
  preferred_contact_method: 'call',
  theme_preference: 'dark',
}

function formatPhoneE164(phone) {
  if (!phone) return null
  const digits = String(phone).replace(/\D/g, '').slice(-10)
  return digits ? `+91${digits}` : null
}

/** Maps setup/profile form state to Supabase profiles row columns only */
export function buildProfilePayload(form, { complete = false, resetCompletion = false } = {}) {
  const hasVehicle = form.has_vehicle === true

  return {
    full_name: form.full_name?.trim() || null,
    email: form.email?.trim() || null,
    phone: formatPhoneE164(form.phone),
    blood_group: form.blood_group || null,
    allergies: form.allergies?.trim() || null,
    medical_conditions: form.medical_conditions?.trim() || null,
    current_medication: form.current_medication?.trim() || null,
    gender: form.gender || null,
    date_of_birth: form.date_of_birth || null,
    home_city: form.home_city?.trim() || null,
    has_vehicle: hasVehicle,
    vehicle_type: hasVehicle ? form.vehicle_type || null : null,
    vehicle_model: hasVehicle ? form.vehicle_model?.trim() || null : null,
    vehicle_number: hasVehicle ? form.vehicle_number?.trim() || null : null,
    fuel_type: hasVehicle ? form.fuel_type || null : null,
    insurance_provider: form.insurance_provider?.trim() || null,
    policy_number: form.policy_number?.trim() || null,
    insurance_expiry_date: form.insurance_expiry_date || null,
    claim_helpline: form.claim_helpline?.trim() || null,
    roadside_assistance_number: form.roadside_assistance_number?.trim() || null,
    emergency_contact_first_name: form.emergency_contact_first_name?.trim() || null,
    emergency_contact_last_name: form.emergency_contact_last_name?.trim() || null,
    emergency_contact_phone: formatPhoneE164(form.emergency_contact_phone),
    emergency_contact_relation: form.emergency_contact_relation?.trim() || null,
    allow_location_sharing: form.allow_location_sharing !== false,
    allow_emergency_alert: form.allow_emergency_alert !== false,
    preferred_contact_method: form.preferred_contact_method || 'call',
    theme_preference: form.theme_preference || 'dark',
    ...(resetCompletion
      ? { profile_completed: false, setup_complete: false }
      : complete
        ? { profile_completed: true, setup_complete: true }
        : {}),
  }
}

function hydrateEmergencyContactFields(profile) {
  let first_name = profile?.emergency_contact_first_name?.trim() || ''
  let last_name = profile?.emergency_contact_last_name?.trim() || ''
  if (!first_name && profile?.emergency_contact_name?.trim()) {
    const parts = profile.emergency_contact_name.trim().split(/\s+/).filter(Boolean)
    first_name = parts[0] || ''
    last_name = parts.slice(1).join(' ')
  }
  return { first_name, last_name }
}

/** Hydrate form state from a profiles row */
export function profileToForm(profile) {
  if (!profile) return { ...EMPTY_PROFILE }
  const emergency = hydrateEmergencyContactFields(profile)
  return {
    ...EMPTY_PROFILE,
    ...profile,
    phone: profile.phone?.replace?.('+91', '') || profile.phone || '',
    emergency_contact_first_name: emergency.first_name,
    emergency_contact_last_name: emergency.last_name,
    emergency_contact_phone:
      profile.emergency_contact_phone?.replace?.('+91', '') ||
      profile.emergency_contact_phone ||
      '',
    emergency_contact_relation: profile.emergency_contact_relation || '',
    vehicle_model: profile.vehicle_model || '',
    insurance_expiry_date: profile.insurance_expiry_date || '',
    roadside_assistance_number: profile.roadside_assistance_number || '',
    claim_helpline: profile.claim_helpline || '',
    theme_preference: profile.theme_preference || 'dark',
    has_vehicle:
      profile.has_vehicle === true
        ? true
        : profile.has_vehicle === false
          ? false
          : profile.vehicle_type || profile.vehicle_number
            ? true
            : null,
  }
}
