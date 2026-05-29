/** Global last Supabase error for dev banner + debugging */

let lastError = null

export const SUPABASE_ERROR_EVENT = 'roadsos:last-supabase-error'

export function setLastSupabaseError(err) {
  if (!err) {
    lastError = null
  } else if (typeof err === 'string') {
    lastError = err
  } else {
    lastError = err.message || String(err)
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SUPABASE_ERROR_EVENT, { detail: lastError }))
  }
}

export function getLastSupabaseError() {
  return lastError
}
