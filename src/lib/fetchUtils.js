import { exactAuthError } from './authErrors'
import { setLastSupabaseError } from './supabaseErrorBus'

export const FETCH_TIMEOUT_MS = 3000
export const UPLOAD_TIMEOUT_MS = 60000

export function withTimeout(promise, ms = FETCH_TIMEOUT_MS, label = 'request') {
  if (arguments.length >= 2 && ms === undefined) {
    return promise
  }
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
    }),
  ])
}

export function logFetch(event, page, userId, extra) {
  const payload = { user: userId ?? null, ...(extra ?? {}) }
  if (event === 'fetch failed') {
    console.error(`[RoadSOS] ${event} — ${page}`, payload)
  } else {
    console.log(`[RoadSOS] ${event} — ${page}`, payload)
  }
}

export function toFetchError(err) {
  const msg = exactAuthError(err)
  setLastSupabaseError(msg)
  return msg
}
