import { useState, useEffect, useCallback, useRef } from 'react'
import { motion } from 'framer-motion'
import { Radio, Flag, Users, Plus, AlertCircle, Star, MapPin } from 'lucide-react'
import MainLayout from '../components/MainLayout'
import { FetchErrorInline } from '../components/FetchErrorInline'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useGeolocation } from '../hooks/useGeolocation'
import { useCommunityReports } from '../hooks/useCommunityReports'
import { isNotificationEnabled } from '../lib/appSettings'
import { isDemoUserId } from '../lib/demoSession'
import { logFetch, toFetchError, FETCH_TIMEOUT_MS } from '../lib/fetchUtils'
import {
  REPORT_TYPE_IDS,
  REPORT_TYPES,
  saveCommunityReport,
  getReportCoords,
  reportTypeMarkerStyle,
} from '../lib/communityReports'
import {
  fetchTrustedContacts,
  fetchProfileForTrustedFallback,
  insertTrustedContact,
  notifyTrustedContactsChanged,
  loadDemoTrustedContacts,
  saveDemoTrustedContacts,
  contactFullName,
  contactInitials,
  formatPhoneDisplay,
  phoneDigits,
  TRUSTED_CONTACTS_CHANGED,
} from '../lib/trustedContactsUtils'

const tabs = [
  { id: 'feed', label: 'Live Feed', icon: Radio },
  { id: 'report', label: 'Report', icon: Flag },
  { id: 'circle', label: 'My Circle', icon: Users },
]

function ReportFeedCard({ item }) {
  const status = (item.status || 'active').toLowerCase()
  const markerStyle = item.markerStyle || reportTypeMarkerStyle(item.report_type)
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-white/[0.08] bg-card p-4"
    >
      <div className="flex items-start gap-3">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[10px] font-bold text-white shadow-md"
          style={{ backgroundColor: markerStyle.color }}
        >
          {markerStyle.label.slice(0, 2).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
            {item.typeLabel}
          </p>
          <p className="font-medium">{item.title || item.typeLabel}</p>
          {item.description && (
            <p className="mt-1 text-sm text-text-secondary line-clamp-3">{item.description}</p>
          )}
          <p className="mt-2 text-xs text-text-secondary">
            {item.distanceText ? `${item.distanceText} away · ` : ''}
            {new Date(item.created_at).toLocaleString()}
          </p>
          <span
            className={`mt-2 inline-block rounded-lg px-2 py-0.5 text-[10px] font-semibold uppercase ${
              status === 'active'
                ? 'bg-warning/20 text-warning'
                : 'bg-white/10 text-text-secondary'
            }`}
          >
            {status}
          </span>
        </div>
      </div>
    </motion.div>
  )
}

export default function Community() {
  const { user, profile } = useAuth()
  const userId = user?.id
  const profileRef = useRef(profile)
  profileRef.current = profile
  const { toast } = useToast()
  const { location, loading: locLoading, getLocation } = useGeolocation()
  const { reports, loading: feedLoading, error: feedError, reload: reloadFeed } =
    useCommunityReports(location)

  const [activeTab, setActiveTab] = useState('feed')
  const [contacts, setContacts] = useState([])
  const [circleLoading, setCircleLoading] = useState(false)
  const [circleError, setCircleError] = useState(null)
  const [circleSaving, setCircleSaving] = useState(false)
  const [reportType, setReportType] = useState('road_block')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [newContact, setNewContact] = useState({
    first_name: '',
    last_name: '',
    phone: '',
    relationship: 'Family',
  })

  const loadCircle = useCallback(async () => {
    if (!userId) {
      setContacts([])
      setCircleLoading(false)
      return
    }
    logFetch('fetch started', 'Community circle', userId)
    setCircleLoading(true)
    setCircleError(null)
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
      setContacts(data)
      logFetch('fetch success', 'Community circle', userId, { count: data.length })
    } catch (err) {
      const msg = toFetchError(err)
      logFetch('fetch failed', 'Community circle', userId, { error: msg })
      setCircleError(msg)
    } finally {
      logFetch('loading false', 'Community circle', userId)
      setCircleLoading(false)
    }
  }, [userId])

  useEffect(() => {
    if (activeTab === 'circle') loadCircle()
  }, [activeTab, loadCircle])

  useEffect(() => {
    const onChange = () => {
      if (activeTab === 'circle') loadCircle()
    }
    window.addEventListener(TRUSTED_CONTACTS_CHANGED, onChange)
    return () => window.removeEventListener(TRUSTED_CONTACTS_CHANGED, onChange)
  }, [activeTab, loadCircle])

  useEffect(() => {
    if (!circleLoading) return undefined
    const safetyTimer = window.setTimeout(() => setCircleLoading(false), FETCH_TIMEOUT_MS + 500)
    return () => window.clearTimeout(safetyTimer)
  }, [circleLoading])

  const submitReport = async (e) => {
    e.preventDefault()
    if (!userId) {
      toast('Please sign in first', 'error')
      return
    }
    if (!title.trim()) {
      toast('Please enter a title', 'error')
      return
    }
    if (!description.trim()) {
      toast('Please describe the issue', 'error')
      return
    }

    setSubmitting(true)
    logFetch('fetch started', 'Community report save', userId)
    try {
      const coords = getReportCoords(location)
      await saveCommunityReport({
        userId,
        reportType,
        title: title.trim(),
        description: description.trim(),
        location: coords,
      })
      logFetch('fetch success', 'Community report save', userId)
      toast('Report submitted. Thank you!', 'success')
      setTitle('')
      setDescription('')
      setActiveTab('feed')
      reloadFeed()
    } catch (err) {
      const msg = toFetchError(err)
      logFetch('fetch failed — saved locally', 'Community report save', userId, { error: msg })
      toast(`${msg}. Saved locally.`, 'error')
      setTitle('')
      setDescription('')
      reloadFeed()
    } finally {
      setSubmitting(false)
    }
  }

  const addContact = async () => {
    if (!userId) return
    if (!newContact.first_name.trim() || !newContact.relationship?.trim() || newContact.phone.replace(/\D/g, '').length < 10) {
      toast('Enter first name, relationship, and phone', 'error')
      return
    }
    const payload = {
      first_name: newContact.first_name.trim(),
      last_name: newContact.last_name.trim(),
      phone: phoneDigits(newContact.phone),
      relationship: newContact.relationship || 'Family',
      is_primary: contacts.length === 0,
    }
    setCircleSaving(true)
    try {
      if (isDemoUserId(userId)) {
        const list = loadDemoTrustedContacts(userId).filter(
          (c) => phoneDigits(c.phone) !== payload.phone
        )
        if (payload.is_primary) list.forEach((c) => (c.is_primary = false))
        const created = { ...payload, id: `tc-${Date.now()}`, user_id: userId }
        list.push(created)
        saveDemoTrustedContacts(userId, list)
        setContacts(list)
      } else {
        const created = await insertTrustedContact(userId, payload)
        setContacts((prev) => [...prev.filter((c) => !c._fromProfile), created])
      }
      notifyTrustedContactsChanged()
      setNewContact({ first_name: '', last_name: '', phone: '', relationship: 'Family' })
      toast('Contact added to your circle', 'success')
    } catch (err) {
      toast(toFetchError(err), 'error')
    } finally {
      setCircleSaving(false)
    }
  }

  return (
    <MainLayout>
      <div className="px-5 pt-12">
        <h1 className="text-2xl font-bold">Community</h1>
        <p className="mt-1 text-sm text-text-secondary">Help nearby · Stay connected</p>

        <div className="mt-6 flex gap-1 rounded-2xl bg-white/5 p-1">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition ${
                activeTab === id ? 'bg-primary text-white' : 'text-text-secondary'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>

        <div className="mt-6 pb-4">
          {activeTab === 'feed' && (
            <div className="space-y-3">
              {!isNotificationEnabled('communityRoad') ? (
                <div className="rounded-2xl border border-white/[0.08] bg-card p-6 text-center">
                  <p className="text-sm font-medium">Community road alerts are off</p>
                  <p className="mt-1 text-xs text-text-secondary">
                    Enable them in Profile → App Settings.
                  </p>
                </div>
              ) : feedLoading ? (
                <p className="text-center text-sm text-text-secondary">Loading...</p>
              ) : feedError ? (
                <FetchErrorInline message={feedError} onRetry={reloadFeed} />
              ) : reports.length === 0 ? (
                <div className="rounded-2xl border border-white/[0.08] bg-card p-8 text-center">
                  <AlertCircle className="mx-auto h-8 w-8 text-text-secondary" />
                  <p className="mt-3 font-medium">No road alerts nearby</p>
                  <p className="mt-1 text-sm text-text-secondary">
                    Community reports will appear here.
                  </p>
                </div>
              ) : (
                reports.map((item) => <ReportFeedCard key={item.id} item={item} />)
              )}
              {isNotificationEnabled('communityRoad') && (
                <div className="rounded-2xl border border-accent/20 bg-accent/5 p-4">
                  <p className="text-sm font-medium text-accent">Safety Alert</p>
                  <p className="mt-1 text-xs text-text-secondary">
                    Drive carefully — heavy rain expected in your area tonight.
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'report' && (
            <form onSubmit={submitReport} className="space-y-4">
              <div>
                <label className="mb-2 block text-sm text-text-secondary">Report type</label>
                <div className="flex flex-wrap gap-2">
                  {REPORT_TYPE_IDS.map((id) => {
                    const markerStyle = reportTypeMarkerStyle(id)
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setReportType(id)}
                        className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm ${
                          reportType === id ? 'bg-primary text-white' : 'bg-white/5 text-text-secondary'
                        }`}
                      >
                        <span
                          className="inline-block h-2 w-2 rounded-full"
                          style={{
                            backgroundColor: reportType === id ? '#fff' : markerStyle.color,
                          }}
                        />
                        {REPORT_TYPES[id].label}
                      </button>
                    )
                  })}
                </div>
              </div>
              <div>
                <label className="mb-2 block text-sm text-text-secondary">Title</label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Short summary of the issue"
                  className="w-full rounded-2xl border border-white/[0.08] bg-card px-4 py-3 outline-none"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm text-text-secondary">Description</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                  placeholder="Describe what you saw..."
                  className="w-full resize-none rounded-2xl border border-white/[0.08] bg-card px-4 py-3 outline-none"
                />
              </div>
              <p className="flex items-center gap-1.5 text-xs text-text-secondary">
                <MapPin className="h-3.5 w-3.5" />
                {locLoading
                  ? 'Getting location…'
                  : location
                    ? 'Current location will be attached'
                    : 'Location unavailable — report will use default city'}
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-2xl bg-primary py-4 font-semibold text-white disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Submit Report'}
              </button>
            </form>
          )}

          {activeTab === 'circle' && (
            <div className="space-y-4">
              {circleLoading ? (
                <p className="text-center text-sm text-text-secondary">Loading...</p>
              ) : circleError ? (
                <FetchErrorInline message={circleError} onRetry={loadCircle} />
              ) : contacts.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/[0.12] bg-card/50 p-8 text-center">
                  <Users className="mx-auto h-10 w-10 text-text-secondary" />
                  <p className="mt-3 font-medium">No trusted contacts added yet</p>
                  <p className="mt-1 text-sm text-text-secondary">
                    Add people who should be alerted during SOS.
                  </p>
                </div>
              ) : (
                contacts.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-card p-4"
                  >
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/20 text-sm font-bold text-primary">
                      {contactInitials(c)}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">{contactFullName(c)}</p>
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
                  </div>
                ))
              )}

              <div className="rounded-2xl border border-dashed border-white/[0.12] bg-card/50 p-4">
                <p className="mb-3 text-sm font-medium">Add trusted contact</p>
                <input
                  placeholder="First name"
                  value={newContact.first_name}
                  onChange={(e) => setNewContact((p) => ({ ...p, first_name: e.target.value }))}
                  className="mb-2 w-full rounded-xl bg-white/5 px-4 py-3 text-sm outline-none"
                />
                <input
                  placeholder="Last name"
                  value={newContact.last_name}
                  onChange={(e) => setNewContact((p) => ({ ...p, last_name: e.target.value }))}
                  className="mb-2 w-full rounded-xl bg-white/5 px-4 py-3 text-sm outline-none"
                />
                <input
                  placeholder="Relationship"
                  value={newContact.relationship}
                  onChange={(e) => setNewContact((p) => ({ ...p, relationship: e.target.value }))}
                  className="mb-2 w-full rounded-xl bg-white/5 px-4 py-3 text-sm outline-none"
                />
                <input
                  placeholder="Phone number"
                  inputMode="tel"
                  value={newContact.phone}
                  onChange={(e) =>
                    setNewContact((p) => ({
                      ...p,
                      phone: e.target.value.replace(/\D/g, '').slice(0, 10),
                    }))
                  }
                  className="mb-3 w-full rounded-xl bg-white/5 px-4 py-3 text-sm outline-none"
                />
                <button
                  type="button"
                  onClick={addContact}
                  disabled={circleSaving}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary/20 py-3 text-sm font-semibold text-primary disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" />
                  {circleSaving ? 'Saving...' : 'Add Contact'}
                </button>
              </div>

              <p className="text-center text-xs text-text-secondary">
                Circle alerts will notify {contacts.length} contact
                {contacts.length !== 1 ? 's' : ''} during SOS
              </p>
            </div>
          )}
        </div>
      </div>
    </MainLayout>
  )
}
