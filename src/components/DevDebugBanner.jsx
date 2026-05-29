import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getLastSupabaseError, SUPABASE_ERROR_EVENT } from '../lib/supabaseErrorBus'

/** Visible in development — auth/profile/route/supabase debug state */
const DEV_BUILD_TAG = 'Home-split-v3'

export default function DevDebugBanner() {
  const location = useLocation()
  const { authLoading, user, profileLoading, profileError } = useAuth()
  const [lastError, setLastError] = useState(getLastSupabaseError())

  useEffect(() => {
    const onError = (e) => setLastError(e.detail ?? getLastSupabaseError())
    window.addEventListener(SUPABASE_ERROR_EVENT, onError)
    return () => window.removeEventListener(SUPABASE_ERROR_EVENT, onError)
  }, [])

  useEffect(() => {
    if (profileError) setLastError(profileError)
  }, [profileError])

  if (!import.meta.env.DEV) return null

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-[9999] border-t border-warning/40 bg-black/90 px-3 py-2 font-mono text-[10px] leading-relaxed text-warning"
      role="status"
      aria-live="polite"
    >
      <div className="mx-auto max-w-[430px]">
        <span className="font-bold text-white">DEV {DEV_BUILD_TAG}</span>
        {' · '}
        authLoading={String(authLoading)}
        {' · '}
        user={user?.id ? `${user.id.slice(0, 8)}…` : 'null'}
        {' · '}
        profileLoading={String(profileLoading)}
        {' · '}
        route={location.pathname}
        {lastError && (
          <>
            {' · '}
            <span className="text-emergency">err={lastError.slice(0, 120)}</span>
          </>
        )}
      </div>
    </div>
  )
}
