import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { X, WifiOff, ChevronRight, MapPin, HeartPulse, Users, FileText, Shield } from 'lucide-react'
import { getEmergencyCache, hasEmergencyCache } from '../lib/offlineEmergencyCache'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { contactFullName } from '../lib/trustedContactsUtils'
import { hasMedicalInfo } from '../lib/medicalUtils'
const EMPTY_MESSAGE =
  'Offline emergency info is not available yet. Open the app once with internet to save your emergency details.'

function Section({ title, icon: Icon, children, action }) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-card p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-text-secondary">
          <Icon className="h-3.5 w-3.5" />
          {title}
        </p>
        {action}
      </div>
      {children}
    </div>
  )
}

function Row({ label, value }) {
  if (!value) return null
  return (
    <p className="text-sm">
      <span className="text-text-secondary">{label}: </span>
      <span className="font-medium">{value}</span>
    </p>
  )
}

export default function EmergencyInfoSheet({ open, onClose, userId }) {
  const navigate = useNavigate()
  const isOnline = useOnlineStatus()
  const cache = useMemo(() => getEmergencyCache(), [open])
  const ready = userId && hasEmergencyCache(userId)

  if (!open) return null

  const go = (path) => {
    onClose()
    navigate(path)
  }

  const medical = cache?.medical
  const profile = cache?.profile
  const insurance = cache?.insurance
  const contacts = cache?.trustedContacts || []
  const documents = cache?.documents || []
  const loc = cache?.lastKnownLocation

  return (
    <div className="fixed inset-0 z-[1300] flex items-end justify-center bg-black/60">
      <div className="flex max-h-[85dvh] w-full max-w-[430px] flex-col rounded-t-3xl border-t border-white/[0.1] bg-card">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
          <div>
            <h2 className="text-lg font-bold">Emergency Information</h2>
            <p className="mt-0.5 text-xs text-text-secondary">Available Offline &amp; During SOS</p>
            {!isOnline && (
              <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-warning/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-warning">
                <WifiOff className="h-3 w-3" />
                Offline mode
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-text-secondary hover:bg-white/5"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 scrollbar-hide">
          {!ready ? (
            <p className="rounded-2xl border border-white/[0.08] bg-white/5 p-4 text-sm text-text-secondary">
              {EMPTY_MESSAGE}
            </p>
          ) : (
            <div className="space-y-3">
              {cache?.savedAt && (
                <p className="text-center text-[10px] text-text-secondary">
                  Last saved {new Date(cache.savedAt).toLocaleString()}
                </p>
              )}

              <Section
                title="Medical ID"
                icon={HeartPulse}
                action={
                  <button type="button" onClick={() => go('/medical')} className="text-xs font-semibold text-primary">
                    Open
                  </button>
                }
              >
                {hasMedicalInfo(medical) || profile?.blood_group ? (
                  <div className="space-y-1">
                    <Row label="Blood group" value={medical?.blood_group || profile?.blood_group} />
                    <Row label="Allergies" value={medical?.allergies || profile?.allergies} />
                    <Row label="Conditions" value={medical?.conditions || profile?.medical_conditions} />
                    <Row label="Medications" value={medical?.medications || profile?.current_medication} />
                    <Row label="Notes" value={medical?.emergency_notes} />
                  </div>
                ) : (
                  <p className="text-sm text-text-secondary">No medical details cached yet.</p>
                )}
              </Section>

              <Section
                title="Trusted contacts"
                icon={Users}
                action={
                  <button type="button" onClick={() => go('/trusted-circle')} className="text-xs font-semibold text-primary">
                    Open
                  </button>
                }
              >
                {contacts.length > 0 ? (
                  <ul className="space-y-2">
                    {contacts.map((c) => (
                      <li key={c.id || contactFullName(c)} className="text-sm">
                        <p className="font-medium">
                          {contactFullName(c)}
                          {c.is_primary ? (
                            <span className="ml-1 text-[10px] font-semibold uppercase text-primary">Primary</span>
                          ) : null}
                        </p>
                        <p className="text-xs text-text-secondary">
                          {c.relationship || 'Contact'}
                          {c.phone ? ` · ${c.phone}` : ''}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : profile?.emergency_contact_phone ? (
                  <div className="text-sm">
                    <p className="font-medium">
                      {[profile.emergency_contact_first_name, profile.emergency_contact_last_name]
                        .filter(Boolean)
                        .join(' ') || 'Emergency contact'}
                    </p>
                    <p className="text-xs text-text-secondary">
                      {profile.emergency_contact_relation || 'Contact'} · {profile.emergency_contact_phone}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-text-secondary">No trusted contacts cached yet.</p>
                )}
              </Section>

              <Section
                title="Insurance"
                icon={Shield}
                action={
                  <button type="button" onClick={() => go('/insurance')} className="text-xs font-semibold text-primary">
                    Open
                  </button>
                }
              >
                {insurance?.insurance_provider || insurance?.policy_number ? (
                  <div className="space-y-1">
                    <Row label="Provider" value={insurance.insurance_provider} />
                    <Row label="Policy" value={insurance.policy_number} />
                    <Row label="Expiry" value={insurance.insurance_expiry_date} />
                    <Row label="Claim helpline" value={insurance.claim_helpline} />
                    <Row label="Roadside" value={insurance.roadside_assistance_number} />
                  </div>
                ) : (
                  <p className="text-sm text-text-secondary">No insurance details cached yet.</p>
                )}
              </Section>

              <Section
                title="Documents"
                icon={FileText}
                action={
                  <button type="button" onClick={() => go('/documents')} className="text-xs font-semibold text-primary">
                    Open
                  </button>
                }
              >
                {documents.length > 0 ? (
                  <>
                    <ul className="space-y-2">
                      {documents.map((d) => (
                        <li key={d.id || d.name} className="text-sm">
                          <p className="font-medium">{d.name}</p>
                          <p className="text-xs text-text-secondary">{d.doc_type || 'Document'}</p>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 text-[11px] text-warning">
                      Document details saved. PDF preview may need internet.
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-text-secondary">No document metadata cached yet.</p>
                )}
              </Section>

              <Section title="Last known location" icon={MapPin}>
                {loc?.latitude != null && loc?.longitude != null ? (
                  <div className="space-y-1 text-sm">
                    <p className="font-medium">
                      {loc.latitude.toFixed(5)}, {loc.longitude.toFixed(5)}
                    </p>
                    {loc.savedAt && (
                      <p className="text-xs text-text-secondary">
                        Saved {new Date(loc.savedAt).toLocaleString()}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => go('/map')}
                      className="mt-1 flex items-center gap-1 text-xs font-semibold text-primary"
                    >
                      Open map <ChevronRight className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <p className="text-sm text-text-secondary">No location cached yet.</p>
                )}
              </Section>
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-white/[0.06] px-5 py-3 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-2xl border border-white/[0.08] bg-white/5 py-3 text-sm font-semibold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
