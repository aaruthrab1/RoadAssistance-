import { useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import {
  setLocationSharingEnabled,
  stopLocationTracking,
} from '../lib/locationTracking'

/** Keeps live GPS watch active for the whole app session. */
export default function LocationTracker() {
  const { profile } = useAuth()
  const sharingEnabled = profile?.allow_location_sharing !== false

  useEffect(() => {
    setLocationSharingEnabled(sharingEnabled)
    return () => stopLocationTracking()
  }, [sharingEnabled])

  return null
}
