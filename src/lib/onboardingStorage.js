const ONBOARDING_KEY = 'roadsos_onboarding_done'

export function hasSeenOnboarding() {
  try {
    return localStorage.getItem(ONBOARDING_KEY) === 'true'
  } catch {
    return false
  }
}

export function markOnboardingSeen() {
  try {
    localStorage.setItem(ONBOARDING_KEY, 'true')
  } catch {
    /* ignore */
  }
}
