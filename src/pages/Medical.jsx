import { useState, useEffect, useCallback, useRef } from 'react'
import { HeartPulse, Save, Eye } from 'lucide-react'
import MobileShell from '../components/MobileShell'
import PageHeader from '../components/PageHeader'
import { FetchErrorInline } from '../components/FetchErrorInline'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { supabase } from '../lib/supabase'
import { isDemoUserId } from '../lib/demoSession'
import { withTimeout, logFetch, toFetchError, FETCH_TIMEOUT_MS } from '../lib/fetchUtils'
import { saveHealthRecord } from '../lib/healthRecordsWrite'
import {
  mergeMedicalData,
  hasMedicalInfo,
  medicalToForm,
  EMPTY_MEDICAL_FORM,
} from '../lib/medicalUtils'
import { profileToForm } from '../lib/profileUtils'
import { FormField, inputClass } from '../components/FormField'
import { getCallUrl } from '../lib/places'
import RoadSosLoadingScreen from '../components/RoadSosLoadingScreen'
import { useLoadingTimeout } from '../hooks/useLoadingTimeout'
import { cacheMedicalSnapshot } from '../lib/offlineEmergencyCache'

const PAGE = 'Medical'
const DEMO_HEALTH_KEY = 'roadsos_demo_health'

const PROFILE_MEDICAL_SELECT =
  'blood_group, allergies, medical_conditions, current_medication'

export default function Medical() {
  const { user, profile, upsertProfile } = useAuth()
  const userId = user?.id
  const { toast } = useToast()
  const mountedRef = useRef(true)
  const profileRef = useRef(profile)
  profileRef.current = profile
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [fetchError, setFetchError] = useState(null)
  const [showEmergencyView, setShowEmergencyView] = useState(false)
  const [showEditor, setShowEditor] = useState(false)
  const [form, setForm] = useState({ ...EMPTY_MEDICAL_FORM })

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const applyMedicalData = useCallback((merged) => {
    const next = medicalToForm(merged)
    if (mountedRef.current) {
      setForm(next)
      setShowEditor(hasMedicalInfo(next))
    }
    return next
  }, [])

  const load = useCallback(async () => {
    if (!userId) {
      if (mountedRef.current) {
        setForm({ ...EMPTY_MEDICAL_FORM })
        setShowEditor(false)
        setFetchError(null)
        setLoading(false)
      }
      return
    }

    logFetch('fetch started', PAGE, userId)
    if (mountedRef.current) {
      setLoading(true)
      setFetchError(null)
    }

    try {
      if (isDemoUserId(userId)) {
        let healthRecord = null
        try {
          const raw = localStorage.getItem(`${DEMO_HEALTH_KEY}_${userId}`)
          if (raw) healthRecord = JSON.parse(raw)
        } catch {
          healthRecord = null
        }
        const merged = mergeMedicalData(healthRecord, profileRef.current)
        applyMedicalData(merged)
        cacheMedicalSnapshot(merged, userId)
        logFetch('fetch success', PAGE, userId, { demo: true, hasData: hasMedicalInfo(merged) })
        return
      }

      const [healthResult, profileResult] = await withTimeout(
        Promise.all([
          supabase.from('health_records').select('*').eq('user_id', userId).maybeSingle(),
          supabase.from('profiles').select(PROFILE_MEDICAL_SELECT).eq('id', userId).maybeSingle(),
        ]),
        FETCH_TIMEOUT_MS,
        PAGE
      )

      if (healthResult.error) throw healthResult.error
      if (profileResult.error) throw profileResult.error

      const merged = mergeMedicalData(
        healthResult.data,
        profileResult.data || profileRef.current
      )
      applyMedicalData(merged)
      cacheMedicalSnapshot(merged, userId)
      logFetch('fetch success', PAGE, userId, { hasData: hasMedicalInfo(merged) })
    } catch (err) {
      const msg = toFetchError(err)
      logFetch('fetch failed', PAGE, userId, { error: msg })
      if (mountedRef.current) {
        setFetchError(msg)
        if (profileRef.current) {
          const fallback = mergeMedicalData(null, profileRef.current)
          applyMedicalData(fallback)
        }
      }
    } finally {
      logFetch('loading false', PAGE, userId)
      if (mountedRef.current) setLoading(false)
    }
  }, [userId, applyMedicalData])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!loading) return undefined
    const safetyTimer = window.setTimeout(() => {
      logFetch('loading false (safety timeout)', PAGE, userId)
      if (mountedRef.current) setLoading(false)
    }, FETCH_TIMEOUT_MS + 500)
    return () => window.clearTimeout(safetyTimer)
  }, [loading, userId])

  const handleSave = async (e) => {
    e.preventDefault()
    if (!userId) return
    setSaving(true)
    logFetch('fetch started', `${PAGE} save`, userId)
    try {
      await withTimeout(
        upsertProfile({
          ...profileToForm(profile),
          blood_group: form.blood_group,
          allergies: form.allergies,
          medical_conditions: form.conditions,
          current_medication: form.medications,
        }),
        FETCH_TIMEOUT_MS,
        `${PAGE} profile save`
      )

      if (isDemoUserId(userId)) {
        localStorage.setItem(`${DEMO_HEALTH_KEY}_${userId}`, JSON.stringify(form))
      } else {
        await withTimeout(
          saveHealthRecord(userId, form, { label: `${PAGE} health_records save` }),
          FETCH_TIMEOUT_MS,
          `${PAGE} health_records save`
        )
      }

      setShowEditor(true)
      cacheMedicalSnapshot(form, userId)
      logFetch('fetch success', `${PAGE} save`, userId)
      toast('Medical ID saved', 'success')
    } catch (err) {
      const msg = toFetchError(err)
      logFetch('fetch failed', `${PAGE} save`, userId, { error: msg })
      toast(msg, 'error')
    } finally {
      logFetch('loading false', `${PAGE} save`, userId)
      setSaving(false)
    }
  }

  const medicalFilled = hasMedicalInfo(form)
  const { showLoading } = useLoadingTimeout(loading)

  if (showLoading) {
    return <RoadSosLoadingScreen message="Getting emergency details ready…" />
  }

  return (
    <MobileShell>
      <PageHeader
        title="Medical ID"
        subtitle="Emergency health info"
        back
        right={
          <button
            type="button"
            disabled={loading}
            onClick={() => setShowEmergencyView(true)}
            className="flex h-10 items-center gap-1 rounded-xl bg-emergency/20 px-3 text-xs font-bold text-emergency disabled:opacity-50"
          >
            <Eye className="h-4 w-4" /> View
          </button>
        }
      />

      {showEmergencyView && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6">
          <div className="w-full max-w-sm rounded-3xl border-2 border-emergency bg-card p-6">
            <h2 className="text-center text-xl font-black text-emergency">EMERGENCY MEDICAL ID</h2>
            <div className="mt-4 space-y-2 text-sm">
              <p><strong>Blood group:</strong> {form.blood_group || '—'}</p>
              <p><strong>Allergies:</strong> {form.allergies || 'None listed'}</p>
              <p><strong>Medical conditions:</strong> {form.conditions || 'None listed'}</p>
              <p><strong>Current medications:</strong> {form.medications || 'None listed'}</p>
              <p><strong>Notes:</strong> {form.emergency_notes || '—'}</p>
              {form.emergency_doctor_phone && (
                <a href={getCallUrl(form.emergency_doctor_phone)} className="mt-2 block text-center font-semibold text-primary">
                  Doctor: {form.emergency_doctor_name || 'Emergency doctor'} — Tap to call
                </a>
              )}
            </div>
            <button type="button" onClick={() => setShowEmergencyView(false)} className="mt-6 w-full rounded-2xl bg-emergency py-3 font-bold text-white">
              Close
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4 px-5 pb-10">
        <div className="flex items-center gap-3 rounded-2xl border border-emergency/20 bg-emergency/5 p-4">
          <HeartPulse className="h-8 w-8 text-emergency" />
          <p className="text-sm text-text-secondary">Visible to first responders during SOS</p>
        </div>

        {fetchError ? (
          <FetchErrorInline message={fetchError} onRetry={load} />
        ) : !medicalFilled && !showEditor ? (
          <div className="rounded-2xl border border-white/[0.08] bg-card p-8 text-center">
            <HeartPulse className="mx-auto h-10 w-10 text-text-secondary" />
            <p className="mt-3 font-medium">No medical information added yet</p>
            <p className="mt-1 text-sm text-text-secondary">
              Add your blood group, allergies and conditions so first responders can help faster.
            </p>
            <button
              type="button"
              onClick={() => setShowEditor(true)}
              className="mt-4 rounded-xl bg-primary px-6 py-2 text-sm font-semibold text-white"
            >
              Add Medical Info
            </button>
          </div>
        ) : (
          <>
            {[
              ['blood_group', 'Blood group'],
              ['allergies', 'Allergies'],
              ['conditions', 'Medical conditions'],
              ['medications', 'Current medications'],
              ['emergency_doctor_name', 'Emergency doctor name'],
              ['emergency_doctor_phone', 'Emergency doctor phone'],
            ].map(([key, label]) => (
              <FormField key={key} label={label}>
                <input
                  className={inputClass}
                  value={form[key]}
                  onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                />
              </FormField>
            ))}
            <FormField label="Notes">
              <textarea
                className={`${inputClass} resize-none`}
                rows={3}
                value={form.emergency_notes}
                onChange={(e) => setForm((f) => ({ ...f, emergency_notes: e.target.value }))}
                placeholder="Additional notes for first responders..."
              />
            </FormField>
            <button type="submit" disabled={saving} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-4 font-semibold text-white disabled:opacity-60">
              <Save className="h-5 w-5" /> {saving ? 'Saving...' : 'Save Medical ID'}
            </button>
          </>
        )}
      </form>
    </MobileShell>
  )
}
