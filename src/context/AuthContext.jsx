import { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from 'react'
import { supabase } from '../lib/supabase'
import {
  getDemoProfile,
  saveDemoProfile,
  isDemoUserId,
  clearDemoSession,
} from '../lib/demoSession'
import { buildProfilePayload, isProfileComplete, setLocalProfileComplete } from '../lib/profileUtils'
import { logProfileRedirect } from '../lib/authHelpers'
import { exactAuthError } from '../lib/authErrors'
import { writeWithSchemaRetry } from '../lib/supabaseWrite'
import { withTimeout, FETCH_TIMEOUT_MS } from '../lib/fetchUtils'
import { setLastSupabaseError } from '../lib/supabaseErrorBus'
import { cacheProfileSnapshot } from '../lib/offlineEmergencyCache'

const AuthContext = createContext(null)
const AUTH_INIT_TIMEOUT_MS = 3000

function emptyProfile(userId) {
  return { id: userId, profile_completed: false, setup_complete: false }
}

function applySession(setSession, setUser, data) {
  if (data?.session) {
    setSession(data.session)
    setUser(data.user ?? data.session.user ?? null)
  }
}

function withCompletionFlags(profile, complete) {
  if (!complete) return profile
  return {
    ...profile,
    profile_completed: true,
    setup_complete: true,
  }
}

function getSessionWithTimeout() {
  return Promise.race([
    supabase.auth.getSession(),
    new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Auth session check timed out')), AUTH_INIT_TIMEOUT_MS)
    }),
  ])
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileError, setProfileError] = useState(null)
  const initDoneRef = useRef(false)

  const fetchProfile = useCallback(async (userId) => {
    console.log('[RoadSOS] fetchProfile — user id:', userId)
    setProfileError(null)

    if (!userId) {
      setProfile(null)
      return null
    }

    setProfile((prev) => (prev?.id === userId ? prev : emptyProfile(userId)))
    setProfileLoading(true)

    try {
      if (isDemoUserId(userId)) {
        const local = getDemoProfile(userId)
        const result = local || emptyProfile(userId)
        console.log('[RoadSOS] fetched profile (demo):', result)
        logProfileRedirect(userId, result, 'fetchProfile')
        cacheProfileSnapshot(result, userId)
        setProfile(result)
        setLastSupabaseError(null)
        return result
      }

      const { data, error } = await withTimeout(
        supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
        FETCH_TIMEOUT_MS,
        'profile fetch'
      )

      if (error) {
        const msg = exactAuthError(error)
        console.error('[RoadSOS] profile fetch failed:', msg)
        setProfileError(msg)
        setLastSupabaseError(msg)
        const fallback = emptyProfile(userId)
        setProfile(fallback)
        logProfileRedirect(userId, fallback, 'fetchProfile-error')
        return fallback
      }

      const result = data ?? emptyProfile(userId)
      if (isProfileComplete(result, userId)) {
        setLocalProfileComplete(userId, true)
      }
      console.log('[RoadSOS] fetched profile:', result)
      logProfileRedirect(userId, result, 'fetchProfile')
      cacheProfileSnapshot(result, userId)
      setProfile(result)
      setLastSupabaseError(null)
      return result
    } catch (err) {
      const msg = exactAuthError(err)
      console.error('[RoadSOS] profile fetch failed:', msg)
      setProfileError(msg)
      setLastSupabaseError(msg)
      const fallback = emptyProfile(userId)
      setProfile(fallback)
      return fallback
    } finally {
      setProfileLoading(false)
    }
  }, [])

  const scheduleProfileFetch = useCallback(
    (userId, delayMs = 100) => {
      if (!userId) return
      window.setTimeout(() => {
        fetchProfile(userId).catch((err) => {
          console.error('[RoadSOS] profile fetch error:', exactAuthError(err))
        })
      }, delayMs)
    },
    [fetchProfile]
  )

  useEffect(() => {
    let mounted = true

    const finishAuthLoading = () => {
      if (mounted) {
        console.log('[RoadSOS] auth loading → false')
        setLoading(false)
      }
    }

    const safetyTimer = window.setTimeout(finishAuthLoading, AUTH_INIT_TIMEOUT_MS)

    getSessionWithTimeout()
      .then(({ data: { session: currentSession }, error }) => {
        if (!mounted) return
        initDoneRef.current = true
        if (error) console.error('[RoadSOS] getSession error:', error.message)

        if (currentSession?.user) {
          console.log('[RoadSOS] auth init — user id:', currentSession.user.id)
          setSession(currentSession)
          setUser(currentSession.user)
          setProfile(emptyProfile(currentSession.user.id))
          scheduleProfileFetch(currentSession.user.id, 150)
        } else {
          console.log('[RoadSOS] auth init — no session')
        }
      })
      .catch((err) => {
        console.error('[RoadSOS] auth init failed:', err?.message || err)
      })
      .finally(() => {
        window.clearTimeout(safetyTimer)
        finishAuthLoading()
      })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (!mounted) return

      // INITIAL_SESSION is handled by getSession() above — skip to avoid duplicate work / deadlock
      if (event === 'INITIAL_SESSION') return

      console.log('[RoadSOS] auth event:', event)

      if (newSession?.user) {
        setSession(newSession)
        setUser(newSession.user)
        setProfile((prev) =>
          prev?.id === newSession.user.id ? prev : emptyProfile(newSession.user.id)
        )
        scheduleProfileFetch(newSession.user.id, 150)
        return
      }

      if (event === 'SIGNED_OUT') {
        setSession(null)
        setUser(null)
        setProfile(null)
        setProfileError(null)
      }
    })

    return () => {
      mounted = false
      window.clearTimeout(safetyTimer)
      subscription.unsubscribe()
    }
  }, [scheduleProfileFetch])

  const signUpWithEmail = useCallback(async ({ email, password, fullName }) => {
    const redirectTo =
      typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : undefined
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        emailRedirectTo: redirectTo,
        data: fullName?.trim() ? { full_name: fullName.trim() } : {},
      },
    })
    if (error) throw error
    return data
  }, [])

  const signInWithPassword = useCallback(async ({ email, password }) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    })
    if (error) throw error
    applySession(setSession, setUser, data)
    return data
  }, [])

  const signOut = useCallback(async () => {
    if (user?.id) setLocalProfileComplete(user.id, false)
    clearDemoSession()
    await supabase.auth.signOut()
    setSession(null)
    setUser(null)
    setProfile(null)
    setProfileError(null)
  }, [user?.id])

  const upsertProfile = useCallback(
    async (updates) => {
      if (!user) throw new Error('Not authenticated')

      const complete = updates.profile_completed === true || updates.setup_complete === true
      const resetCompletion =
        updates.profile_completed === false && updates.setup_complete === false
      const row = buildProfilePayload(updates, { complete, resetCompletion })
      const payload = {
        id: user.id,
        ...row,
        updated_at: new Date().toISOString(),
      }

      if (complete) {
        payload.setup_complete = true
        payload.profile_completed = true
      }
      if (resetCompletion) {
        payload.setup_complete = false
        payload.profile_completed = false
      }

      if (isDemoUserId(user.id)) {
        const data = saveDemoProfile(user.id, withCompletionFlags(payload, complete))
        if (complete) setLocalProfileComplete(user.id, true)
        console.log('[RoadSOS] profile saved (demo):', data)
        setProfile(data)
        logProfileRedirect(user.id, data, 'upsertProfile')
        return data
      }

      const data = await writeWithSchemaRetry(
        (body) =>
          supabase.from('profiles').upsert(body, { onConflict: 'id' }).select().single(),
        payload,
        { table: 'profiles' }
      )

      const merged = withCompletionFlags(data || payload, complete)
      if (complete) setLocalProfileComplete(user.id, true)
      if (resetCompletion) setLocalProfileComplete(user.id, false)
      console.log('[RoadSOS] profile saved:', merged)
      console.log('[RoadSOS] setup_complete:', merged.setup_complete)
      console.log('[RoadSOS] profile_completed:', merged.profile_completed)
      setProfile(merged)
      logProfileRedirect(user.id, merged, 'upsertProfile')
      return merged
    },
    [user]
  )

  const refreshProfile = useCallback(() => {
    if (user) return fetchProfile(user.id)
    return Promise.resolve(null)
  }, [user, fetchProfile])

  const setupComplete =
    profile?.profile_completed === true ||
    profile?.setup_complete === true ||
    isProfileComplete(profile, user?.id)

  const value = useMemo(
    () => ({
      session,
      user,
      profile,
      loading,
      authLoading: loading,
      profileLoading,
      profileError,
      isAuthenticated: !!user,
      setupComplete,
      signUpWithEmail,
      signInWithPassword,
      signOut,
      upsertProfile,
      refreshProfile,
    }),
    [
      session,
      user,
      profile,
      loading,
      profileLoading,
      profileError,
      setupComplete,
      signUpWithEmail,
      signInWithPassword,
      signOut,
      upsertProfile,
      refreshProfile,
    ]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return ctx
}
