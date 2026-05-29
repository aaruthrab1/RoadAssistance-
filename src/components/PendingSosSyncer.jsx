import { useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { syncPendingSosRequests } from '../lib/pendingSosSync'

/** Syncs pending SOS requests when the app comes back online */
export default function PendingSosSyncer() {
  const { user } = useAuth()
  const isOnline = useOnlineStatus()

  useEffect(() => {
    if (!user?.id || !isOnline) return
    syncPendingSosRequests(user.id)
  }, [user?.id, isOnline])

  return null
}
