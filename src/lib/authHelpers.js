import { isProfileComplete, isLocalProfileComplete } from './profileUtils'

/** Temporary debug logs for setup redirect / profile loading */
export function logProfileRedirect(userId, profile, source = 'auth') {
  const complete = isProfileComplete(profile, userId)
  const destination = complete ? '/home' : '/setup'
  console.log('[RoadSOS] profile redirect check', {
    source,
    userId,
    profile,
    setup_complete: profile?.setup_complete,
    profile_completed: profile?.profile_completed,
    localComplete: userId ? isLocalProfileComplete(userId) : false,
    destination,
  })
  return destination
}

/** Internal / placeholder emails created for phone-demo auth — not the user's real inbox */
export function isPlaceholderAuthEmail(email) {
  if (!email || typeof email !== 'string') return false
  return /@roadsos\.app$/i.test(email.trim())
}

/** Names we should not copy into setup (generic or derived from login) */
export function isPlaceholderDisplayName(name) {
  if (!name || typeof name !== 'string') return true
  const n = name.trim()
  if (!n) return true
  const lower = n.toLowerCase()
  return (
    lower === 'roadsos user' ||
    lower === 'user' ||
    lower === 'road sos user'
  )
}

export function phoneDigitsFromUser(user) {
  const raw =
    user?.phone ||
    user?.user_metadata?.phone ||
    ''
  const digits = String(raw).replace(/\D/g, '')
  if (digits.length >= 10) {
    return digits.length > 10 ? digits.slice(-10) : digits
  }
  return ''
}

/** Values safe to pre-fill on the setup form (user enters name & real email themselves) */
export function getSetupPrefill(user) {
  const email = user?.email?.trim() || ''
  const metaName = user?.user_metadata?.full_name

  return {
    full_name: isPlaceholderDisplayName(metaName) ? '' : metaName.trim(),
    email: isPlaceholderAuthEmail(email) ? '' : email,
    phone: phoneDigitsFromUser(user),
  }
}

export function postAuthPath(profile, userId) {
  logProfileRedirect(userId ?? profile?.id, profile, 'postAuthPath')
  return isProfileComplete(profile, userId ?? profile?.id) ? '/home' : '/setup'
}
