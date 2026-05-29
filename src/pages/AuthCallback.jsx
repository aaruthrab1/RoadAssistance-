import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import MobileShell from '../components/MobileShell'
import { FetchErrorInline } from '../components/FetchErrorInline'
import RoadSosLoadingScreen from '../components/RoadSosLoadingScreen'
import { supabase } from '../lib/supabase'
import { postAuthPath } from '../lib/authHelpers'
import { exactAuthError } from '../lib/authErrors'
import { withTimeout, FETCH_TIMEOUT_MS } from '../lib/fetchUtils'

/** Handles email confirmation / magic-link redirects */
export default function AuthCallback() {
  const navigate = useNavigate()
  const [error, setError] = useState(null)

  useEffect(() => {
    const handle = async () => {
      try {
        const {
          data: { session },
          error: sessionError,
        } = await withTimeout(supabase.auth.getSession(), FETCH_TIMEOUT_MS, 'auth callback session')

        if (sessionError) throw sessionError
        if (!session?.user) {
          setError('Sign-in link expired or invalid. Please sign in again.')
          return
        }

        const { data: profile, error: profileError } = await withTimeout(
          supabase
            .from('profiles')
            .select('profile_completed, setup_complete')
            .eq('id', session.user.id)
            .maybeSingle(),
          FETCH_TIMEOUT_MS,
          'auth callback profile'
        )
        if (profileError) throw profileError

        await new Promise((resolve) => window.setTimeout(resolve, 200))
        navigate(postAuthPath(profile, session.user.id), { replace: true })
      } catch (err) {
        setError(exactAuthError(err))
      }
    }
    handle()
  }, [navigate])

  if (error) {
    return (
      <MobileShell className="items-center justify-center px-6">
        <div className="w-full max-w-sm space-y-4">
          <FetchErrorInline message={error} onRetry={() => window.location.reload()} />
          <button
            type="button"
            onClick={() => navigate('/auth', { replace: true })}
            className="w-full rounded-2xl border border-white/[0.08] bg-card py-3 text-sm font-semibold"
          >
            Back to sign in
          </button>
        </div>
      </MobileShell>
    )
  }

  return <RoadSosLoadingScreen message="Securing your RoadSOS data…" />
}
