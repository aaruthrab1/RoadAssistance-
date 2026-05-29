const DEMO_SESSION_KEY = 'roadsos_demo_session'
const DEMO_PROFILE_KEY = 'roadsos_demo_profile'

export function getDemoSession() {
  try {
    const raw = localStorage.getItem(DEMO_SESSION_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function saveDemoSession(phone) {
  const digits = phone.replace(/\D/g, '')
  const e164 = phone.startsWith('+') ? `+${digits}` : `+91${digits}`
  const user = {
    id: `demo-${digits}`,
    phone: e164,
    email: `p${digits}@roadsos.app`,
    user_metadata: { phone: e164, is_demo: true },
  }
  localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(user))
  return user
}

export function clearDemoSession() {
  localStorage.removeItem(DEMO_SESSION_KEY)
}

export function getDemoProfile(userId) {
  try {
    const raw = localStorage.getItem(`${DEMO_PROFILE_KEY}_${userId}`)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function saveDemoProfile(userId, profile) {
  localStorage.setItem(`${DEMO_PROFILE_KEY}_${userId}`, JSON.stringify(profile))
  return profile
}

export function isDemoUserId(id) {
  return typeof id === 'string' && id.startsWith('demo-')
}

const DEMO_EMERGENCIES_KEY = 'roadsos_demo_emergencies'

export function getDemoEmergencies(userId) {
  try {
    const raw = localStorage.getItem(`${DEMO_EMERGENCIES_KEY}_${userId}`)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function addDemoEmergency(userId, request) {
  const list = getDemoEmergencies(userId)
  const entry = {
    id: `demo-er-${Date.now()}`,
    user_id: userId,
    status: 'active',
    created_at: new Date().toISOString(),
    ...request,
  }
  list.unshift(entry)
  localStorage.setItem(`${DEMO_EMERGENCIES_KEY}_${userId}`, JSON.stringify(list))
  return entry
}
