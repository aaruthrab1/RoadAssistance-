import { useEffect, useState, useCallback, useRef } from 'react'
import { Phone, MessageCircle, Plus, Star, Trash2, Users } from 'lucide-react'
import MainLayout from '../components/MainLayout'
import { FetchErrorInline } from '../components/FetchErrorInline'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { isDemoUserId } from '../lib/demoSession'
import { getWhatsAppUrl, getCallUrl } from '../lib/places'
import { withTimeout, logFetch, toFetchError, FETCH_TIMEOUT_MS } from '../lib/fetchUtils'
import {
  fetchTrustedContacts,
  fetchProfileForTrustedFallback,
  insertTrustedContact,
  deleteTrustedContact,
  notifyTrustedContactsChanged,
  loadDemoTrustedContacts,
  saveDemoTrustedContacts,
  mergeContactsWithProfileFallback,
  contactFullName,
  contactInitials,
  formatPhoneDisplay,
  phoneDigits,
  TRUSTED_CONTACTS_CHANGED,
} from '../lib/trustedContactsUtils'
import { cacheTrustedContactsSnapshot } from '../lib/offlineEmergencyCache'
import { FormField, inputClass } from '../components/FormField'
import RoadSosLoadingScreen from '../components/RoadSosLoadingScreen'
import { useLoadingTimeout } from '../hooks/useLoadingTimeout'

const PAGE = 'TrustedCircle'
const EMPTY_FORM = {
  first_name: '',
  last_name: '',
  phone: '',
  relationship: '',
  is_primary: false,
}

function isContactFormValid(form) {
  return (
    Boolean(form.first_name.trim()) &&
    Boolean(form.relationship.trim()) &&
    phoneDigits(form.phone).length >= 10
  )
}

export default function TrustedCircle() {
  const { user, profile } = useAuth()
  const userId = user?.id
  const profileRef = useRef(profile)
  profileRef.current = profile
  const mountedRef = useRef(true)
  const { toast } = useToast()
  const [contacts, setContacts] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [fetchError, setFetchError] = useState(null)
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ ...EMPTY_FORM })

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const load = useCallback(async () => {
    if (!userId) {
      if (mountedRef.current) {
        setContacts([])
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
      let profileData = profileRef.current
      if (!isDemoUserId(userId)) {
        try {
          profileData = (await fetchProfileForTrustedFallback(userId)) || profileData
        } catch {
          /* use cached profile */
        }
      }
      const data = await fetchTrustedContacts(userId, profileData)
      if (mountedRef.current) setContacts(data)
      cacheTrustedContactsSnapshot(data, userId)
      logFetch('fetch success', PAGE, userId, { count: data.length })
    } catch (err) {
      const msg = toFetchError(err)
      logFetch('fetch failed', PAGE, userId, { error: msg })
      if (mountedRef.current) {
        setFetchError(msg)
        const fallback = mergeContactsWithProfileFallback([], profileRef.current)
        setContacts(fallback)
      }
    } finally {
      logFetch('loading false', PAGE, userId)
      if (mountedRef.current) setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    const onChange = () => load()
    window.addEventListener(TRUSTED_CONTACTS_CHANGED, onChange)
    return () => window.removeEventListener(TRUSTED_CONTACTS_CHANGED, onChange)
  }, [load])

  useEffect(() => {
    if (!loading) return undefined
    const safetyTimer = window.setTimeout(() => {
      logFetch('loading false (safety timeout)', PAGE, userId)
      if (mountedRef.current) setLoading(false)
    }, FETCH_TIMEOUT_MS + 500)
    return () => window.clearTimeout(safetyTimer)
  }, [loading, userId])

  const addContact = async (e) => {
    e?.preventDefault?.()
    if (!userId) return

    if (!isContactFormValid(form)) {
      toast('Please enter name, relationship and phone number.', 'error')
      return
    }

    const payload = {
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      phone: phoneDigits(form.phone),
      relationship: form.relationship.trim(),
      is_primary: form.is_primary,
    }
    setSaving(true)
    logFetch('fetch started', `${PAGE} add`, userId)
    try {
      let updatedList
      if (isDemoUserId(userId)) {
        const list = loadDemoTrustedContacts(userId).filter(
          (c) => phoneDigits(c.phone) !== payload.phone
        )
        if (payload.is_primary) list.forEach((c) => (c.is_primary = false))
        const created = { ...payload, id: `tc-${Date.now()}`, user_id: userId }
        list.push(created)
        saveDemoTrustedContacts(userId, list)
        updatedList = mergeContactsWithProfileFallback(list, profileRef.current)
      } else {
        const created = await insertTrustedContact(userId, payload)
        updatedList = mergeContactsWithProfileFallback(
          [...contacts.filter((c) => !c._fromProfile), created],
          profileRef.current
        )
      }

      if (mountedRef.current) setContacts(updatedList)
      cacheTrustedContactsSnapshot(
        updatedList.filter((c) => !c._fromProfile),
        userId
      )
      notifyTrustedContactsChanged()
      logFetch('fetch success', `${PAGE} add`, userId)
      toast('Trusted contact added', 'success')
      setForm({ ...EMPTY_FORM })
      setShowAdd(false)
    } catch (err) {
      toast(toFetchError(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  const canAddContact = isContactFormValid(form)

  const remove = async (contact) => {
    if (contact._fromProfile) {
      toast('Edit your primary emergency contact in Profile', 'info')
      return
    }
    setSaving(true)
    try {
      if (isDemoUserId(userId)) {
        const list = loadDemoTrustedContacts(userId).filter((c) => c.id !== contact.id)
        saveDemoTrustedContacts(userId, list)
        if (mountedRef.current) {
          setContacts(mergeContactsWithProfileFallback(list, profileRef.current))
        }
      } else {
        await deleteTrustedContact(contact.id)
        if (mountedRef.current) {
          setContacts((prev) => prev.filter((c) => c.id !== contact.id))
        }
      }
      notifyTrustedContactsChanged()
      toast('Contact removed', 'info')
    } catch (err) {
      toast(toFetchError(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  const hasContacts = contacts.length > 0
  const { showLoading } = useLoadingTimeout(loading)

  if (showLoading) {
    return <RoadSosLoadingScreen message="Getting emergency details ready…" />
  }

  return (
    <MainLayout>
      <div className="px-5 pt-12 pb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Trusted Circle</h1>
            <p className="text-sm text-text-secondary">Alerted during SOS</p>
          </div>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary"
          >
            <Plus className="h-5 w-5 text-white" />
          </button>
        </div>

        {fetchError ? (
          <FetchErrorInline className="mt-8" message={fetchError} onRetry={load} />
        ) : !hasContacts ? (
          <div className="mt-8 rounded-2xl border border-dashed border-white/[0.12] bg-card/50 p-8 text-center">
            <Users className="mx-auto h-10 w-10 text-text-secondary" />
            <p className="mt-3 font-medium">No trusted contacts added yet</p>
            <p className="mt-1 text-sm text-text-secondary">
              Add people who should be alerted during SOS.
            </p>
            <button
              type="button"
              onClick={() => setShowAdd(true)}
              className="mt-4 rounded-xl bg-primary px-6 py-2 text-sm font-semibold text-white"
            >
              Add Contact
            </button>
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            {contacts.map((c) => (
              <div
                key={c.id}
                className="rounded-2xl border border-white/[0.08] bg-gradient-to-br from-card to-white/[0.02] p-4"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/20 text-sm font-bold text-primary">
                    {contactInitials(c)}
                  </div>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">{contactFullName(c)}</p>
                      {c.is_primary && (
                        <span className="flex items-center gap-0.5 rounded-md bg-warning/20 px-1.5 py-0.5 text-[10px] font-bold text-warning">
                          <Star className="h-3 w-3" />{' '}
                          {c._fromProfile ? 'Primary Emergency Contact' : 'Primary'}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-text-secondary">{c.relationship || 'Contact'}</p>
                    <p className="text-sm text-text-secondary">{formatPhoneDisplay(c.phone)}</p>
                  </div>
                  {!c._fromProfile && (
                    <button type="button" onClick={() => remove(c)} disabled={saving}>
                      <Trash2 className="h-4 w-4 text-text-secondary" />
                    </button>
                  )}
                </div>
                <div className="mt-3 flex gap-2">
                  <a
                    href={getCallUrl(c.phone)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/5 py-2.5 text-sm font-semibold"
                  >
                    <Phone className="h-4 w-4" /> Call
                  </a>
                  <a
                    href={getWhatsAppUrl(c.phone, 'RoadSOS — I need help on the road.')}
                    target="_blank"
                    rel="noreferrer"
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-success/20 py-2.5 text-sm font-semibold text-success"
                  >
                    <MessageCircle className="h-4 w-4" /> WhatsApp
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}

        {showAdd && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60">
            <form
              onSubmit={addContact}
              className="w-full max-w-[430px] rounded-t-3xl border-t border-white/[0.08] bg-card p-6 pb-safe"
            >
              <h3 className="text-lg font-bold">Add trusted contact</h3>
              <div className="mt-4 space-y-3">
                <FormField label="First Name">
                  <input
                    className={inputClass}
                    value={form.first_name}
                    autoComplete="given-name"
                    onChange={(e) => setForm((f) => ({ ...f, first_name: e.target.value }))}
                  />
                </FormField>
                <FormField label="Last Name">
                  <input
                    className={inputClass}
                    value={form.last_name}
                    autoComplete="family-name"
                    onChange={(e) => setForm((f) => ({ ...f, last_name: e.target.value }))}
                  />
                </FormField>
                <FormField label="Relationship">
                  <input
                    className={inputClass}
                    placeholder="Brother, Parent, Spouse..."
                    value={form.relationship}
                    onChange={(e) => setForm((f) => ({ ...f, relationship: e.target.value }))}
                  />
                </FormField>
                <FormField label="Phone Number">
                  <input
                    className={inputClass}
                    inputMode="tel"
                    autoComplete="tel"
                    value={form.phone}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))
                    }
                  />
                </FormField>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.is_primary}
                    onChange={(e) => setForm((f) => ({ ...f, is_primary: e.target.checked }))}
                  />
                  Primary emergency contact
                </label>
              </div>
              <button
                type="button"
                disabled={saving || !canAddContact}
                onClick={addContact}
                className="mt-5 w-full rounded-2xl bg-primary py-4 text-base font-semibold text-white disabled:opacity-50"
              >
                {saving ? 'Adding…' : 'Add Contact'}
              </button>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="mt-3 w-full py-2 text-sm text-text-secondary"
              >
                Cancel
              </button>
            </form>
          </div>
        )}
      </div>
    </MainLayout>
  )
}
