import { useState, useEffect } from 'react'
import { Shield, Phone, FileWarning, Save, X } from 'lucide-react'
import MobileShell from '../components/MobileShell'
import PageHeader from '../components/PageHeader'
import { FetchErrorInline } from '../components/FetchErrorInline'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { getCallUrl, getWhatsAppUrl } from '../lib/places'
import { withTimeout, logFetch, toFetchError } from '../lib/fetchUtils'
import { profileToForm } from '../lib/profileUtils'
import { phoneDigits } from '../lib/trustedContactsUtils'
import {
  CLAIM_CHECKLIST,
  buildClaimWhatsAppText,
  getClaimNotes,
  saveClaimNotes,
} from '../lib/claimStorage'
import { FormField, inputClass } from '../components/FormField'
import { cacheProfileSnapshot } from '../lib/offlineEmergencyCache'

const PAGE = 'Insurance'

export default function Insurance() {
  const { user, profile, profileError, refreshProfile, upsertProfile } = useAuth()
  const { toast } = useToast()
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(null)
  const [showClaim, setShowClaim] = useState(false)
  const [claimNotes, setClaimNotes] = useState('')
  const [form, setForm] = useState({
    insurance_provider: '',
    policy_number: '',
    insurance_expiry_date: '',
    claim_helpline: '',
    roadside_assistance_number: '',
  })

  useEffect(() => {
    if (profile) {
      setForm({
        insurance_provider: profile.insurance_provider || '',
        policy_number: profile.policy_number || '',
        insurance_expiry_date: profile.insurance_expiry_date || '',
        claim_helpline: profile.claim_helpline || '',
        roadside_assistance_number: profile.roadside_assistance_number || '',
      })
      if (user?.id) cacheProfileSnapshot(profile, user.id)
    }
  }, [profile, user?.id])

  useEffect(() => {
    if (user?.id) setClaimNotes(getClaimNotes(user.id))
  }, [user?.id])

  const expiryDate = form.insurance_expiry_date ? new Date(form.insurance_expiry_date) : null
  const expirySoon =
    expiryDate &&
    !Number.isNaN(expiryDate.getTime()) &&
    expiryDate < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)

  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    setSaveError(null)
    logFetch('fetch started', `${PAGE} save`, user?.id)
    try {
      await withTimeout(
        upsertProfile({
          ...profileToForm(profile),
          ...form,
          insurance_expiry_date: form.insurance_expiry_date,
          has_vehicle: profile?.has_vehicle ?? true,
        }),
        undefined,
        `${PAGE} save`
      )
      await refreshProfile()
      cacheProfileSnapshot({ ...profile, ...form }, user?.id)
      logFetch('fetch success', `${PAGE} save`, user?.id)
      toast('Policy details saved', 'success')
    } catch (err) {
      const msg = toFetchError(err)
      logFetch('fetch failed', `${PAGE} save`, user?.id, { error: msg })
      setSaveError(msg)
      toast(msg, 'error')
    } finally {
      logFetch('loading false', `${PAGE} save`, user?.id)
      setSaving(false)
    }
  }

  const insurerPhone = phoneDigits(form.claim_helpline)
  const roadsidePhone = phoneDigits(form.roadside_assistance_number)

  const openClaimHelp = () => {
    if (user?.id) saveClaimNotes(user.id, claimNotes)
    setShowClaim(true)
  }

  const shareClaimWhatsApp = () => {
    const claimForm = {
      ...form,
      insurance_expiry_date: form.insurance_expiry_date,
    }
    const text = buildClaimWhatsAppText(claimForm, claimNotes)
    const phone = phoneDigits(form.claim_helpline) || phoneDigits(form.roadside_assistance_number)
    if (phone) {
      window.open(getWhatsAppUrl(phone, text), '_blank', 'noopener,noreferrer')
      return
    }
    toast('Add a claim helpline or roadside number to share via WhatsApp', 'error')
  }

  return (
    <MobileShell>
      <PageHeader title="Policy Assist" subtitle="Insurance, claims and roadside help" back />
      <form onSubmit={save} className="space-y-4 px-5 pb-10">
        <div className="flex items-center gap-4 rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 to-accent/5 p-5">
          <Shield className="h-10 w-10 text-primary shrink-0" />
          <div>
            <p className="font-semibold">Motor insurance</p>
            <p className="text-sm text-text-secondary">Keep policy details for emergencies</p>
          </div>
        </div>

        {saveError && <FetchErrorInline message={saveError} onRetry={() => save({ preventDefault: () => {} })} />}

        {profileError && (
          <FetchErrorInline className="mt-2" message={profileError} onRetry={() => refreshProfile()} />
        )}

        {expirySoon && (
          <div className="flex gap-3 rounded-2xl border border-warning/30 bg-warning/10 p-4">
            <FileWarning className="h-5 w-5 text-warning shrink-0" />
            <p className="text-sm text-warning">Policy expiring soon — renew to stay covered</p>
          </div>
        )}

        <FormField label="Insurance provider">
          <input className={inputClass} value={form.insurance_provider} onChange={(e) => setForm((f) => ({ ...f, insurance_provider: e.target.value }))} placeholder="e.g. ICICI Lombard" />
        </FormField>
        <FormField label="Policy number">
          <input className={inputClass} value={form.policy_number} onChange={(e) => setForm((f) => ({ ...f, policy_number: e.target.value }))} />
        </FormField>
        <FormField label="Expiry date">
          <input className={inputClass} type="date" value={form.insurance_expiry_date} onChange={(e) => setForm((f) => ({ ...f, insurance_expiry_date: e.target.value }))} />
        </FormField>
        <FormField label="Claim helpline">
          <input className={inputClass} inputMode="tel" value={form.claim_helpline} onChange={(e) => setForm((f) => ({ ...f, claim_helpline: e.target.value }))} />
        </FormField>
        <FormField label="Roadside assistance">
          <input className={inputClass} inputMode="tel" value={form.roadside_assistance_number} onChange={(e) => setForm((f) => ({ ...f, roadside_assistance_number: e.target.value }))} />
        </FormField>

        <button type="submit" disabled={saving} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-4 font-semibold text-white disabled:opacity-60">
          <Save className="h-5 w-5" /> {saving ? 'Saving...' : 'Save Policy Details'}
        </button>

        {insurerPhone && (
          <a href={getCallUrl(insurerPhone)} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/[0.08] bg-card py-4 font-semibold">
            <Phone className="h-5 w-5 text-primary" /> Call Insurer
          </a>
        )}
        {roadsidePhone && (
          <a href={getCallUrl(roadsidePhone)} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/[0.08] bg-card py-4 font-semibold">
            <Phone className="h-5 w-5 text-primary" /> Call Roadside Assistance
          </a>
        )}
        <button
          type="button"
          onClick={openClaimHelp}
          className="w-full rounded-2xl border border-accent/30 bg-accent/10 py-4 font-semibold text-accent"
        >
          Start Claim Assist
        </button>
      </form>

      {showClaim && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60">
          <div className="w-full max-w-[430px] rounded-t-3xl border-t border-white/[0.08] bg-card p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Claim Assist</h3>
              <button type="button" onClick={() => setShowClaim(false)} aria-label="Close">
                <X className="h-5 w-5 text-text-secondary" />
              </button>
            </div>
            <ul className="mt-4 space-y-2 text-sm text-text-secondary">
              {CLAIM_CHECKLIST.map((item) => (
                <li key={item} className="flex gap-2">
                  <span className="text-accent">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <FormField label="Incident notes" className="mt-4">
              <textarea
                className={`${inputClass} resize-none`}
                rows={3}
                value={claimNotes}
                onChange={(e) => {
                  setClaimNotes(e.target.value)
                  if (user?.id) saveClaimNotes(user.id, e.target.value)
                }}
                placeholder="What happened, location, damage details..."
              />
            </FormField>
            <button
              type="button"
              onClick={shareClaimWhatsApp}
              className="mt-4 w-full rounded-2xl bg-accent py-3 font-semibold text-white"
            >
              Share claim details on WhatsApp
            </button>
            <button
              type="button"
              onClick={() => setShowClaim(false)}
              className="mt-3 w-full py-2 text-sm text-text-secondary"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </MobileShell>
  )
}
