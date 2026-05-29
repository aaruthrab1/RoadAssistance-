import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight, Check, AlertCircle } from 'lucide-react'
import MobileShell from '../components/MobileShell'
import {
  PROFILE_SECTIONS,
  ProfileDetailsAccordion,
  SectionCompletionSummary,
} from '../components/ProfileDetailsSections'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { EMPTY_PROFILE } from '../lib/profileUtils'
import { getSetupPrefill } from '../lib/authHelpers'
import { exactAuthError } from '../lib/authErrors'
import { completeSetupSave } from '../lib/setupSync'
import { withTimeout, logFetch } from '../lib/fetchUtils'

export default function Setup() {
  const navigate = useNavigate()
  const { user, upsertProfile, setupComplete, loading: authLoading } = useAuth()
  const { toast } = useToast()
  const [step, setStep] = useState(0)
  const [openSection, setOpenSection] = useState('personal')
  const [loading, setLoading] = useState(false)
  const [nameError, setNameError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [form, setForm] = useState({ ...EMPTY_PROFILE })
  const sectionRefs = useRef({})

  useEffect(() => {
    if (loading || authLoading) return
    if (setupComplete) {
      console.log('[RoadSOS] setup page — already complete, go home')
      navigate('/home', { replace: true })
    }
  }, [loading, authLoading, setupComplete, navigate])

  useEffect(() => {
    if (form.full_name.trim()) setNameError('')
  }, [form.full_name])

  useEffect(() => {
    if (!user) return
    const prefill = getSetupPrefill(user)
    setForm((f) => ({
      ...f,
      full_name: prefill.full_name || f.full_name,
      email: prefill.email || f.email,
      phone: prefill.phone || f.phone,
    }))
  }, [user])

  const set = (key, val) => setForm((f) => ({ ...f, [key]: val }))

  const openSectionAt = (sectionId, stepIndex) => {
    setOpenSection(sectionId)
    setStep(stepIndex)
    requestAnimationFrame(() => {
      sectionRefs.current[sectionId]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const handleSectionOpen = (sectionId) => {
    const index = PROFILE_SECTIONS.findIndex((s) => s.id === sectionId)
    if (index >= 0) openSectionAt(sectionId, index)
  }

  const goNext = (e) => {
    e?.preventDefault?.()
    setNameError('')

    if (step === 0 && !form.full_name.trim()) {
      setNameError('Please enter your full name to continue')
      toast('Please enter your full name', 'error')
      openSectionAt('personal', 0)
      return
    }

    if (step < PROFILE_SECTIONS.length - 1) {
      const next = step + 1
      openSectionAt(PROFILE_SECTIONS[next].id, next)
      return
    }

    handleFinish()
  }

  const handleFinish = async () => {
    if (!form.full_name.trim()) {
      openSectionAt('personal', 0)
      setNameError('Please enter your full name')
      return
    }

    setLoading(true)
    setSaveError('')
    try {
      logFetch('fetch started', 'Setup finish', user?.id)

      const saved = await withTimeout(
        completeSetupSave({ user, form, upsertProfile }),
        undefined,
        'Setup finish'
      )

      logFetch('fetch success', 'Setup finish', user?.id, { saved })
      console.log('[RoadSOS] setup_complete:', saved?.setup_complete)
      console.log('[RoadSOS] profile_completed:', saved?.profile_completed)

      toast('Profile complete!', 'success')
      navigate('/home', { replace: true })
    } catch (err) {
      const msg = exactAuthError(err)
      logFetch('fetch failed', 'Setup finish', user?.id, { error: msg })
      setSaveError(msg)
      toast(msg, 'error')
    } finally {
      logFetch('loading false', 'Setup finish', user?.id)
      setLoading(false)
    }
  }

  const currentLabel = PROFILE_SECTIONS[step]?.label || 'Personal'

  return (
    <MobileShell disableScroll className="flex flex-col">
      <div className="shrink-0 px-5 pt-12 pb-2">
        <h1 className="text-2xl font-bold">Profile details</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Step {step + 1} of {PROFILE_SECTIONS.length} — {currentLabel}
        </p>
        <div className="mt-3 flex gap-1">
          {PROFILE_SECTIONS.map((_, i) => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full transition-colors duration-300 ${
                i <= step ? 'bg-primary' : 'bg-white/10'
              }`}
            />
          ))}
        </div>
        <SectionCompletionSummary form={form} />
      </div>

      <form onSubmit={goNext} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-5 pb-4 scrollbar-hide">
          <ProfileDetailsAccordion
            form={form}
            set={set}
            setForm={setForm}
            openSection={openSection}
            onOpenSection={handleSectionOpen}
            nameError={nameError}
            sectionRefs={sectionRefs}
          />
          <div className="h-4" />
        </div>

        <div className="shrink-0 border-t border-white/[0.08] bg-card/95 px-5 py-4 pb-safe backdrop-blur-md">
          {saveError && (
            <div className="mb-3 flex gap-2 rounded-2xl border border-emergency/30 bg-emergency/10 px-4 py-3 text-sm text-emergency">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{saveError}</span>
            </div>
          )}
          <button
            type="submit"
            disabled={loading}
            className="flex h-14 min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-primary text-base font-semibold text-white disabled:opacity-60"
          >
            {loading ? (
              'Saving...'
            ) : step === PROFILE_SECTIONS.length - 1 ? (
              <>
                <Check className="h-5 w-5" /> Finish
              </>
            ) : (
              <>
                Continue <ChevronRight className="h-5 w-5" />
              </>
            )}
          </button>
          {step === 0 && (
            <p className="mt-2 text-center text-xs text-text-secondary">
              * Full name required · other fields optional
            </p>
          )}
        </div>
      </form>
    </MobileShell>
  )
}
