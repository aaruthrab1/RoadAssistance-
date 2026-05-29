import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Moon,
  Sun,
  Monitor,
  MapPin,
  Bell,
  Shield,
  Database,
  ChevronRight,
  Trash2,
} from 'lucide-react'
import MainLayout from '../components/MainLayout'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useToast } from '../context/ToastContext'
import { useAppSettings } from '../hooks/useAppSettings'
import { LOCATION_MODES } from '../lib/appSettings'
import { profileToForm } from '../lib/profileUtils'
import { clearLastKnownLocation, clearLocalSosDrafts } from '../lib/sosStorage'

function Section({ title, children }) {
  return (
    <section className="mt-6">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-secondary">{title}</h2>
      <div className="space-y-2">{children}</div>
    </section>
  )
}

function OptionButton({ active, onClick, disabled, icon: Icon, label, hint }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-medium transition disabled:opacity-60 ${
        active
          ? 'border-primary/40 bg-primary/10 text-primary'
          : 'border-white/[0.08] bg-card text-text-secondary'
      }`}
    >
      {Icon && <Icon className="h-5 w-5 shrink-0" />}
      <span className="flex-1">
        {label}
        {hint && <span className="mt-0.5 block text-xs font-normal text-text-secondary">{hint}</span>}
      </span>
      {active && (
        <span className="text-[10px] font-bold uppercase tracking-wide">Active</span>
      )}
    </button>
  )
}

function ToggleRow({ label, hint, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-3 rounded-2xl border border-white/[0.08] bg-card px-4 py-4">
      <span className="text-sm">
        <span className="font-medium">{label}</span>
        {hint && <span className="mt-0.5 block text-xs text-text-secondary">{hint}</span>}
      </span>
      <input
        type="checkbox"
        className="mt-1 shrink-0"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  )
}

export default function AppSettings() {
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const { toast } = useToast()
  const { preference: themePreference, setTheme, savingTheme, options: themeOptions } = useTheme()
  const { settings, update } = useAppSettings()
  const [showProfileData, setShowProfileData] = useState(false)

  const profilePreview = profile ? profileToForm(profile) : null

  const handleClearLocation = () => {
    clearLastKnownLocation()
    toast('Cached location cleared', 'success')
  }

  const handleClearDrafts = () => {
    if (!user?.id) return
    clearLocalSosDrafts(user.id)
    toast('Local SOS drafts cleared', 'success')
  }

  return (
    <MainLayout>
      <div className="px-5 pt-12 pb-8">
        <button
          type="button"
          onClick={() => navigate('/profile')}
          className="mb-4 flex items-center gap-2 text-sm text-text-secondary"
        >
          <ArrowLeft className="h-4 w-4" />
          Profile
        </button>

        <h1 className="text-xl font-bold">App Settings</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Appearance and app preferences. Emergency options stay under Profile → Safety.
        </p>

        <Section title="Appearance">
          {themeOptions.map((opt) => {
            const Icon = opt.id === 'light' ? Sun : opt.id === 'system' ? Monitor : Moon
            return (
              <OptionButton
                key={opt.id}
                icon={Icon}
                label={opt.label}
                active={themePreference === opt.id}
                disabled={savingTheme}
                onClick={() => setTheme(opt.id)}
              />
            )
          })}
        </Section>

        <Section title="Location preference">
          <OptionButton
            icon={MapPin}
            label="Use live GPS"
            hint="Always try to capture your current position when sending SOS."
            active={settings.locationMode === LOCATION_MODES.LIVE_ONLY}
            onClick={() => update({ locationMode: LOCATION_MODES.LIVE_ONLY })}
          />
          <OptionButton
            icon={MapPin}
            label="Use last known location if GPS fails"
            hint="Fall back to the last saved location when GPS is unavailable."
            active={settings.locationMode === LOCATION_MODES.LIVE_WITH_FALLBACK}
            onClick={() => update({ locationMode: LOCATION_MODES.LIVE_WITH_FALLBACK })}
          />
        </Section>

        <Section title="Emergency alert preference">
          <ToggleRow
            label="Alert trusted contacts for Accident and Medical"
            hint="Automatically notify your circle for accident and medical SOS."
            checked={settings.emergencyAlertAutoAccidentMedical !== false}
            onChange={(checked) => update({ emergencyAlertAutoAccidentMedical: checked })}
          />
          <ToggleRow
            label="Ask before alerting for other SOS types"
            hint="Confirm before notifying contacts for breakdown, fuel, and other types."
            checked={settings.emergencyAlertAskBeforeOther !== false}
            onChange={(checked) => update({ emergencyAlertAskBeforeOther: checked })}
          />
          <p className="rounded-xl bg-white/5 px-3 py-2 text-xs text-text-secondary">
            Master emergency alerts can be turned off in{' '}
            <Link to="/profile" className="font-semibold text-primary">
              Profile → Safety
            </Link>
            .
          </p>
        </Section>

        <Section title="Notification preference">
          <ToggleRow
            label="SOS updates"
            checked={settings.notifications.sosUpdates !== false}
            onChange={(checked) =>
              update({ notifications: { ...settings.notifications, sosUpdates: checked } })
            }
          />
          <ToggleRow
            label="Weather safety alerts"
            checked={settings.notifications.weatherSafety !== false}
            onChange={(checked) =>
              update({ notifications: { ...settings.notifications, weatherSafety: checked } })
            }
          />
          <ToggleRow
            label="Community road alerts"
            checked={settings.notifications.communityRoad !== false}
            onChange={(checked) =>
              update({ notifications: { ...settings.notifications, communityRoad: checked } })
            }
          />
        </Section>

        <Section title="App information">
          <button
            type="button"
            onClick={() => navigate('/onboarding?review=1')}
            className="flex w-full items-center gap-3 rounded-2xl border border-white/[0.08] bg-card px-4 py-3 text-left text-sm"
          >
            <Shield className="h-5 w-5 shrink-0 text-primary" />
            <span className="flex-1 font-medium">View Introduction</span>
            <ChevronRight className="h-4 w-4 text-text-secondary" />
          </button>
        </Section>

        <Section title="Data & privacy">
          <button
            type="button"
            onClick={handleClearLocation}
            className="flex w-full items-center gap-3 rounded-2xl border border-white/[0.08] bg-card px-4 py-3 text-left text-sm"
          >
            <Trash2 className="h-5 w-5 shrink-0 text-text-secondary" />
            Clear cached location
          </button>
          <button
            type="button"
            onClick={handleClearDrafts}
            className="flex w-full items-center gap-3 rounded-2xl border border-white/[0.08] bg-card px-4 py-3 text-left text-sm"
          >
            <Trash2 className="h-5 w-5 shrink-0 text-text-secondary" />
            Clear local SOS drafts
          </button>
          <button
            type="button"
            onClick={() => setShowProfileData((v) => !v)}
            className="flex w-full items-center gap-3 rounded-2xl border border-white/[0.08] bg-card px-4 py-3 text-left text-sm"
          >
            <Database className="h-5 w-5 shrink-0 text-text-secondary" />
            <span className="flex-1 font-medium">View saved profile data</span>
            <ChevronRight
              className={`h-4 w-4 text-text-secondary transition ${showProfileData ? 'rotate-90' : ''}`}
            />
          </button>
          {showProfileData && (
            <div className="rounded-2xl border border-white/[0.08] bg-card/80 p-4 text-xs">
              {!profilePreview ? (
                <p className="text-text-secondary">No profile loaded.</p>
              ) : (
                <dl className="space-y-2">
                  {[
                    ['Name', profilePreview.full_name],
                    ['Phone', profilePreview.phone],
                    ['Email', profilePreview.email],
                    ['Blood group', profilePreview.blood_group],
                    ['Emergency contact', profilePreview.emergency_contact_first_name],
                    ['Emergency phone', profilePreview.emergency_contact_phone],
                    ['Vehicle', profilePreview.vehicle_type],
                    ['Vehicle number', profilePreview.vehicle_number],
                  ]
                    .filter(([, v]) => v)
                    .map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-2">
                        <dt className="text-text-secondary">{k}</dt>
                        <dd className="text-right font-medium">{v}</dd>
                      </div>
                    ))}
                </dl>
              )}
              <Link
                to="/profile"
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary"
              >
                Edit in Profile
                <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
          )}
        </Section>

        <div className="mt-8 flex gap-2 rounded-2xl border border-white/[0.08] bg-card/60 p-3 text-xs text-text-secondary">
          <Shield className="h-4 w-4 shrink-0 text-primary" />
          <p>
            Theme is saved to your account when signed in. Other preferences are stored on this device
            for instant use.
          </p>
        </div>

        <div className="mt-4 flex gap-2 rounded-2xl border border-white/[0.08] bg-card/60 p-3 text-xs text-text-secondary">
          <Bell className="h-4 w-4 shrink-0 text-accent" />
          <p>Notification toggles apply when those features check your preferences.</p>
        </div>
      </div>
    </MainLayout>
  )
}
