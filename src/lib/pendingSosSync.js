import { supabase } from './supabase'
import { writeWithSchemaRetry } from './supabaseWrite'
import { withTimeout } from './fetchUtils'
import { isDemoUserId, addDemoEmergency } from './demoSession'
import { saveLocalEmergency } from './sosStorage'

const PENDING_KEY_PREFIX = 'roadsos_pending_sos_requests_'

function pendingKey(userId) {
  return `${PENDING_KEY_PREFIX}${userId}`
}

export function getPendingSosRequests(userId) {
  if (!userId) return []
  try {
    const raw = localStorage.getItem(pendingKey(userId))
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function savePendingSosRequest(userId, payload) {
  if (!userId) return null
  const entry = {
    id: `pending-${Date.now()}`,
    created_at: new Date().toISOString(),
    payload,
  }
  const list = [entry, ...getPendingSosRequests(userId)]
  try {
    localStorage.setItem(pendingKey(userId), JSON.stringify(list))
  } catch {
    /* ignore */
  }
  return entry
}

function removePendingById(userId, id) {
  const list = getPendingSosRequests(userId).filter((item) => item.id !== id)
  try {
    localStorage.setItem(pendingKey(userId), JSON.stringify(list))
  } catch {
    /* ignore */
  }
}

export async function syncPendingSosRequests(userId) {
  if (!userId || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return { synced: 0, failed: 0 }
  }

  const pending = getPendingSosRequests(userId)
  if (!pending.length) return { synced: 0, failed: 0 }

  let synced = 0
  let failed = 0

  for (const item of pending) {
    const payload = item.payload
    if (!payload) {
      removePendingById(userId, item.id)
      continue
    }

    try {
      if (isDemoUserId(userId)) {
        addDemoEmergency(userId, payload)
      } else {
        await withTimeout(
          writeWithSchemaRetry(
            (body) => supabase.from('emergency_requests').insert(body),
            payload,
            { table: 'emergency_requests' }
          ),
          undefined,
          'pending SOS sync'
        )
      }
      removePendingById(userId, item.id)
      synced += 1
    } catch {
      failed += 1
      saveLocalEmergency(userId, payload)
    }
  }

  if (synced > 0) {
    window.dispatchEvent(new CustomEvent('roadsos:sos-sent'))
  }

  return { synced, failed }
}
