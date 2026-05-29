import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import {
  fetchCommunityReports,
  enrichReport,
  COMMUNITY_REPORTS_CHANGED,
  getLocalReports,
} from '../lib/communityReports'
import { FETCH_TIMEOUT_MS, logFetch, toFetchError } from '../lib/fetchUtils'

const PAGE = 'CommunityReports'

export function useCommunityReports(location) {
  const { user } = useAuth()
  const userId = user?.id
  const mountedRef = useRef(true)
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const userLat = location?.latitude
  const userLng = location?.longitude

  const load = useCallback(async () => {
    if (!userId) {
      if (mountedRef.current) {
        setReports([])
        setError(null)
        setLoading(false)
      }
      return
    }

    logFetch('fetch started', PAGE, userId)
    if (mountedRef.current) {
      setLoading(true)
      setError(null)
    }

    try {
      const raw = await fetchCommunityReports(userId)
      const enriched = raw.map((r) => enrichReport(r, userLat, userLng))
      if (mountedRef.current) setReports(enriched)
      logFetch('fetch success', PAGE, userId, { count: enriched.length })
    } catch (err) {
      const msg = toFetchError(err)
      logFetch('fetch failed', PAGE, userId, { error: msg })
      if (mountedRef.current) {
        setError(msg)
        const local = getLocalReports(userId)
        const enriched = local.map((r) => enrichReport(r, userLat, userLng))
        setReports(enriched)
      }
    } finally {
      logFetch('loading false', PAGE, userId)
      if (mountedRef.current) setLoading(false)
    }
  }, [userId, userLat, userLng])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    const onChange = () => load()
    window.addEventListener(COMMUNITY_REPORTS_CHANGED, onChange)
    return () => window.removeEventListener(COMMUNITY_REPORTS_CHANGED, onChange)
  }, [load])

  useEffect(() => {
    if (!loading) return undefined
    const safetyTimer = window.setTimeout(() => {
      logFetch('loading false (safety timeout)', PAGE, userId)
      if (mountedRef.current) setLoading(false)
    }, FETCH_TIMEOUT_MS + 500)
    return () => window.clearTimeout(safetyTimer)
  }, [loading, userId])

  return { reports, loading, error, reload: load }
}
