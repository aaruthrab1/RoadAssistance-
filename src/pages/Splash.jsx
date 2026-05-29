import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { logProfileRedirect } from '../lib/authHelpers'
import { hasSeenOnboarding } from '../lib/onboardingStorage'
import RoadSosLoadingScreen from '../components/RoadSosLoadingScreen'

/** Routes after app-level splash completes. */
export default function Splash() {
  const navigate = useNavigate()
  const { authLoading, isAuthenticated, setupComplete, user, profile } = useAuth()

  useEffect(() => {
    if (!hasSeenOnboarding()) {
      navigate('/onboarding', { replace: true })
      return
    }

    if (authLoading) return

    if (isAuthenticated) {
      const dest = setupComplete ? '/home' : '/setup'
      logProfileRedirect(user?.id, profile, `Splash→${dest}`)
      navigate(dest, { replace: true })
      return
    }

    navigate('/auth', { replace: true })
  }, [authLoading, isAuthenticated, setupComplete, user, profile, navigate])

  if (!hasSeenOnboarding()) return null

  if (authLoading) {
    return <RoadSosLoadingScreen message="Preparing your safety dashboard…" />
  }

  return null
}
