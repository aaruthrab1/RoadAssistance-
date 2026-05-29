import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Droplet, Car, LogOut, Save, AlertTriangle, Settings, ChevronRight } from 'lucide-react'
import MainLayout from '../components/MainLayout'
import {
  ProfileDetailsAccordion,
  SectionCompletionSummary,
} from '../components/ProfileDetailsSections'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { supabase } from '../lib/supabase'
import { isDemoUserId, getDemoEmergencies } from '../lib/demoSession'
import { EMPTY_PROFILE, profileToForm } from '../lib/profileUtils'
import { withTimeout, toFetchError } from '../lib/fetchUtils'
import { cacheProfileSnapshot } from '../lib/offlineEmergencyCache'

export default function Profile() {
  const navigate = useNavigate()
  const { user, profile, upsertProfile, signOut, refreshProfile } = useAuth()
  const { toast } = useToast()
  const [form, setForm] = useState({ ...EMPTY_PROFILE })
  const [saving, setSaving] = useState(false)
  const [history, setHistory] = useState([])
  const [openSection, setOpenSection] = useState('personal')

  useEffect(() => {
    if (profile) {
      setForm(profileToForm(profile))
    }
  }, [profile])

  useEffect(() => {
    if (!user) return
    if (isDemoUserId(user.id)) {
      setHistory(getDemoEmergencies(user.id).slice(0, 10))
      return
    }
    supabase
      .from('emergency_requests')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10)
      .then(({ data }) => setHistory(data || []))
  }, [user])

  const set = (key, val) => setForm((f) => ({ ...f, [key]: val }))

  const handleSave = async () => {
    setSaving(true)
    try {
      await withTimeout(
        upsertProfile({
          ...form,
          profile_completed: profile?.profile_completed || profile?.setup_complete || false,
        }),
        undefined,
        'Profile save'
      )
      await refreshProfile()
      cacheProfileSnapshot({ ...profile, ...form }, user?.id)
      toast('Profile updated successfully', 'success')
    } catch (err) {
      toast(toFetchError(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleSignOut = async () => {
    try {
      await signOut()
      navigate('/auth', { replace: true })
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  const initials = (form.full_name || 'U')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const safetyNote = (
    <p className="rounded-xl bg-white/5 px-3 py-2 text-xs text-text-secondary">
      Emergency-related options only. For theme and app preferences, use{' '}
      <Link to="/profile/app-settings" className="font-semibold text-primary">
        App Settings
      </Link>
      .
    </p>
  )

  return (
    <MainLayout>
      <div className="px-5 pt-12 pb-8">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-primary to-accent text-2xl font-bold">
              {initials}
            </div>
            <h1 className="mt-4 text-xl font-bold">{form.full_name || 'Your Profile'}</h1>
            <p className="text-sm text-text-secondary">{form.email || user?.email}</p>
            {form.phone && <p className="text-sm text-text-secondary">+91 {form.phone}</p>}
            <div className="mt-3 flex gap-2">
              {form.blood_group && (
                <span className="flex items-center gap-1 rounded-full bg-emergency/20 px-3 py-1 text-xs font-semibold text-emergency">
                  <Droplet className="h-3 w-3" /> {form.blood_group}
                </span>
              )}
              {form.vehicle_type && (
                <span className="flex items-center gap-1 rounded-full bg-primary/20 px-3 py-1 text-xs font-semibold text-primary">
                  <Car className="h-3 w-3" /> {form.vehicle_type}
                </span>
              )}
            </div>
          </div>

          <Link
            to="/profile/app-settings"
            className="mt-6 flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-card px-4 py-4 transition hover:border-primary/30"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15">
              <Settings className="h-5 w-5 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">App Settings</p>
              <p className="text-xs text-text-secondary">Appearance, location, alerts & privacy</p>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-text-secondary" />
          </Link>

          <h2 className="mt-6 text-sm font-semibold text-text-secondary">Profile details</h2>
          <SectionCompletionSummary form={form} />

          <div className="mt-4">
            <ProfileDetailsAccordion
              form={form}
              set={set}
              setForm={setForm}
              openSection={openSection}
              onOpenSection={setOpenSection}
              safetyNote={safetyNote}
            />
          </div>

          <section className="mt-8">
            <h2 className="mb-3 text-sm font-semibold text-text-secondary">Emergency History</h2>
            {history.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-card p-8 text-center">
                <AlertTriangle className="mx-auto h-8 w-8 text-text-secondary/50" />
                <p className="mt-3 text-sm text-text-secondary">No emergency history</p>
              </div>
            ) : (
              <div className="space-y-2">
                {history.map((h) => (
                  <div key={h.id} className="rounded-2xl border border-white/[0.08] bg-card px-4 py-3">
                    <p className="text-sm font-medium capitalize">{h.emergency_type}</p>
                    <p className="text-xs text-text-secondary">
                      {h.severity} · {new Date(h.created_at).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="sticky bottom-2 z-10 mt-6 flex gap-3 rounded-2xl border border-white/[0.08] bg-card/95 p-3 backdrop-blur-md">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-primary py-4 font-semibold text-white disabled:opacity-60"
            >
              <Save className="h-5 w-5" /> {saving ? 'Saving...' : 'Save Changes'}
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex items-center justify-center rounded-2xl border border-white/[0.08] bg-card px-5"
            >
              <LogOut className="h-5 w-5 text-text-secondary" />
            </button>
          </div>
        </div>
    </MainLayout>
  )
}
