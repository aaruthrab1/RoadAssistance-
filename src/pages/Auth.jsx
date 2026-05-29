import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Shield, AlertCircle } from 'lucide-react'
import MobileShell from '../components/MobileShell'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { exactAuthError } from '../lib/authErrors'
import { postAuthPath } from '../lib/authHelpers'

export default function Auth() {
  const navigate = useNavigate()
  const { signInWithPassword, signUpWithEmail, refreshProfile } = useAuth()
  const { toast } = useToast()

  const [emailMode, setEmailMode] = useState('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleEmailSignIn = async (e) => {
    e.preventDefault()
    setError('')
    if (!email.trim() || password.length < 6) {
      setError('Enter your email and password (at least 6 characters)')
      return
    }
    setLoading(true)
    try {
      const data = await signInWithPassword({ email, password })
      if (!data?.session) {
        setError('Signed in but session missing. Refresh and try again.')
        return
      }
      toast('Welcome back!', 'success')
      const profile = await refreshProfile()
      const userId = data.session.user.id
      navigate(postAuthPath(profile, userId), { replace: true })
    } catch (err) {
      const msg = exactAuthError(err)
      setError(msg)
      toast(msg, 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleEmailSignUp = async (e) => {
    e.preventDefault()
    setError('')
    if (!email.trim() || password.length < 6) {
      setError('Enter a valid email and password (at least 6 characters)')
      return
    }
    setLoading(true)
    try {
      const signUpData = await signUpWithEmail({
        email,
        password,
        fullName: displayName.trim() || undefined,
      })

      if (signUpData?.session?.user) {
        toast('Account created!', 'success')
        const profile = await refreshProfile()
        navigate(postAuthPath(profile, signUpData.session.user.id), { replace: true })
        return
      }

      try {
        const data = await signInWithPassword({ email, password })
        if (!data?.session) {
          setError('Account created. Check your email to confirm, then sign in.')
          toast('Check your email to confirm your account', 'info')
          setEmailMode('signin')
          return
        }
        toast('Account created!', 'success')
        navigate(postAuthPath(await refreshProfile(), data.session.user.id), { replace: true })
      } catch (signInErr) {
        const msg = exactAuthError(signInErr)
        if (signUpData?.user && !signUpData?.session) {
          setError('Account created! Check your email to confirm, then sign in.')
          toast('Check your email to confirm your account', 'info')
          setEmailMode('signin')
          return
        }
        setError(msg)
        toast(msg, 'error')
      }
    } catch (err) {
      const msg = exactAuthError(err)
      setError(msg)
      toast(msg, 'error')
    } finally {
      setLoading(false)
    }
  }

  const ErrorBanner = error ? (
    <div className="mb-4 flex gap-2 rounded-2xl border border-emergency/30 bg-emergency/10 px-4 py-3 text-sm text-emergency">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{error}</span>
    </div>
  ) : null

  return (
    <MobileShell>
      <div className="flex flex-col px-6 pt-16 pb-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
            <Shield className="h-7 w-7 text-primary" />
          </div>
          <h1 className="text-2xl font-bold">Sign in to RoadSOS</h1>
          <p className="mt-2 text-sm text-text-secondary">
            Use your email and password to sign in or create an account.
          </p>
        </motion.div>

        {ErrorBanner}

        <div className="flex flex-1 flex-col">
          <div className="mb-4 flex rounded-xl bg-white/5 p-1">
            <button
              type="button"
              onClick={() => {
                setEmailMode('signin')
                setError('')
              }}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold ${
                emailMode === 'signin' ? 'bg-card text-text-primary' : 'text-text-secondary'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setEmailMode('signup')
                setError('')
              }}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold ${
                emailMode === 'signup' ? 'bg-card text-text-primary' : 'text-text-secondary'
              }`}
            >
              Create Account
            </button>
          </div>

          <form
            onSubmit={emailMode === 'signin' ? handleEmailSignIn : handleEmailSignUp}
            className="flex flex-col gap-4"
          >
            {emailMode === 'signup' && (
              <div>
                <label className="mb-2 block text-sm font-medium text-text-secondary">
                  Your name <span className="font-normal text-text-secondary/70">(optional)</span>
                </label>
                <input
                  type="text"
                  autoComplete="name"
                  placeholder="How we should address you"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-2xl border border-white/[0.08] bg-card px-4 py-4 outline-none focus:border-primary/50"
                />
              </div>
            )}

            <div>
              <label className="mb-2 block text-sm font-medium text-text-secondary">
                Email
              </label>
              <input
                type="email"
                autoComplete="email"
                placeholder="you@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-2xl border border-white/[0.08] bg-card px-4 py-4 outline-none focus:border-primary/50"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-text-secondary">
                Password
              </label>
              <input
                type="password"
                autoComplete={emailMode === 'signup' ? 'new-password' : 'current-password'}
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-2xl border border-white/[0.08] bg-card px-4 py-4 outline-none focus:border-primary/50"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-4 font-semibold text-white disabled:opacity-60"
            >
              {loading
                ? 'Please wait...'
                : emailMode === 'signin'
                  ? 'Sign In'
                  : 'Create Account'}
              <ArrowRight className="h-5 w-5" />
            </button>
          </form>
        </div>
      </div>
    </MobileShell>
  )
}
