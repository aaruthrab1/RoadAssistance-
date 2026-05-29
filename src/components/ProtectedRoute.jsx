import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { logProfileRedirect } from '../lib/authHelpers'
import { useLoadingTimeout } from '../hooks/useLoadingTimeout'
import RoadSosLoadingScreen from './RoadSosLoadingScreen'

export function ProtectedRoute({ children, requireSetup = true }) {
  const { isAuthenticated, authLoading, setupComplete, profileLoading, user, profile } = useAuth()
  const location = useLocation()

  const profileBoot = Boolean(user?.id && profileLoading && !profile?.full_name)
  const { showLoading: showProfileBoot } = useLoadingTimeout(profileBoot)

  if (authLoading) {
    return <RoadSosLoadingScreen message="Preparing your safety dashboard…" />
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" state={{ from: location }} replace />
  }

  if (showProfileBoot) {
    return <RoadSosLoadingScreen message="Securing your RoadSOS data…" />
  }

  const skipSetupGate = profileLoading && !setupComplete
  if (requireSetup && !setupComplete && !skipSetupGate) {
    logProfileRedirect(user?.id, profile, 'ProtectedRoute→setup')
    return <Navigate to="/setup" replace />
  }

  return children
}

export function PublicOnlyRoute({ children }) {
  const { isAuthenticated, authLoading, setupComplete, profileLoading, user, profile } = useAuth()

  if (authLoading) {
    return <RoadSosLoadingScreen message="Preparing your safety dashboard…" />
  }

  if (isAuthenticated) {
    const goHome = setupComplete || profileLoading
    const dest = goHome ? '/home' : '/setup'
    logProfileRedirect(user?.id, profile, `PublicOnlyRoute→${dest}`)
    return <Navigate to={dest} replace />
  }

  return children
}
