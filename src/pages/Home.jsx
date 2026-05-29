import { useEffect, useState, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Wrench,
  Hospital,
  Shield,
  FolderOpen,
  HeartPulse,
  Users,
  FileText,
  Route,
  AlertTriangle,
  ChevronRight,
  MapPin,
  Car,
  Sparkles,
} from 'lucide-react'
import MainLayout from '../components/MainLayout'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { isDemoUserId, getDemoEmergencies } from '../lib/demoSession'
import { getLocalEmergencies } from '../lib/sosStorage'
import { getProfileCompletion } from '../lib/profileUtils'
import { mergeMedicalData, hasMedicalInfo } from '../lib/medicalUtils'
import {
  contactFullName,
  fetchTrustedContacts,
  loadDemoTrustedContacts,
  mergeContactsWithProfileFallback,
  TRUSTED_CONTACTS_CHANGED,
} from '../lib/trustedContactsUtils'
import { useGeolocation } from '../hooks/useGeolocation'
import { useWeather } from '../hooks/useWeather'
import WeatherSafetyCard from '../components/WeatherSafetyCard'
import { isNotificationEnabled } from '../lib/appSettings'
import {
  cacheDocumentsSnapshot,
  cacheMedicalSnapshot,
  cacheProfileSnapshot,
  cacheTrustedContactsSnapshot,
} from '../lib/offlineEmergencyCache'
import EmergencyInfoSheet from '../components/EmergencyInfoSheet'
import RoadSosLoadingScreen from '../components/RoadSosLoadingScreen'
import { useLoadingTimeout } from '../hooks/useLoadingTimeout'
import { FetchErrorInline } from '../components/FetchErrorInline'
import { withTimeout, logFetch, toFetchError, FETCH_TIMEOUT_MS } from '../lib/fetchUtils'

const PAGE = 'Home'
const DEMO_DOCS_KEY = 'roadsos_demo_docs'
const DEMO_HEALTH_KEY = 'roadsos_demo_health'

const quickActions = [
  { label: 'Find Mechanic', helper: 'Nearby repair', icon: Wrench, path: '/mechanic', color: 'text-warning' },
  { label: 'Hospitals & Safe Zones', helper: 'Hospitals, police', icon: Hospital, path: '/map?category=hospital', color: 'text-emergency' },
  { label: 'Policy Assist', helper: 'Insurance, claims and roadside help', icon: Shield, path: '/insurance', color: 'text-primary' },
  { label: 'Doc Locker', helper: 'RC, licence', icon: FolderOpen, path: '/documents', color: 'text-accent' },
  { label: 'Medical ID', helper: 'Health card', icon: HeartPulse, path: '/medical', color: 'text-emergency' },
  { label: 'Trusted Circle', helper: 'Family alerts', icon: Users, path: '/trusted-circle', color: 'text-primary' },
]

function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

/** Safety net — force section loading off after timeout */
function useLoadingSafety(loading, setLoading, label, userId) {
  useEffect(() => {
    if (!loading) return undefined
    const t = window.setTimeout(() => {
      logFetch('loading false (safety timeout)', label, userId)
      setLoading(false)
    }, FETCH_TIMEOUT_MS + 500)
    return () => window.clearTimeout(t)
  }, [loading, label, userId, setLoading])
}

export default function Home() {
  const navigate = useNavigate()
  const { profile, user, profileError, profileLoading, refreshProfile } = useAuth()
  const profileRef = useRef(profile)
  profileRef.current = profile

  const { location, error: locError, loading: locLoading, getLocation, isLive, usingLastKnown, ageLabel } =
    useGeolocation()
  const { weather, loading: weatherLoading, error: weatherError, usingFallback, reload: reloadWeather } =
    useWeather({ location, locLoading })

  const [recent, setRecent] = useState([])
  const [recentLoading, setRecentLoading] = useState(false)
  const [recentError, setRecentError] = useState(null)

  const [docCount, setDocCount] = useState(0)
  const [docsLoading, setDocsLoading] = useState(false)
  const [docsError, setDocsError] = useState(null)

  const [medicalHasData, setMedicalHasData] = useState(false)
  const [medicalBloodGroup, setMedicalBloodGroup] = useState('')
  const [medicalLoading, setMedicalLoading] = useState(false)
  const [medicalError, setMedicalError] = useState(null)

  const [trustedCount, setTrustedCount] = useState(0)
  const [trustedLabel, setTrustedLabel] = useState('')
  const [trustedLoading, setTrustedLoading] = useState(false)
  const [trustedError, setTrustedError] = useState(null)

  const [vehicleSheet, setVehicleSheet] = useState(null)
  const [emergencySheetOpen, setEmergencySheetOpen] = useState(false)

  const userId = user?.id
  const hasVehicle = profile?.has_vehicle === true

  const loadRecent = useCallback(async () => {
    if (!userId) return
    logFetch('fetch started', `${PAGE} recent`, userId)
    setRecentLoading(true)
    setRecentError(null)
    try {
      if (isDemoUserId(userId)) {
        setRecent(getDemoEmergencies(userId).slice(0, 5))
        logFetch('fetch success', `${PAGE} recent`, userId, { demo: true })
        return
      }
      const { data, error } = await withTimeout(
        supabase
          .from('emergency_requests')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(5),
        FETCH_TIMEOUT_MS,
        `${PAGE} recent`
      )
      if (error) throw error
      const merged = [...getLocalEmergencies(userId), ...(data || [])]
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .slice(0, 5)
      setRecent(merged)
      logFetch('fetch success', `${PAGE} recent`, userId, { count: merged.length })
    } catch (err) {
      const msg = toFetchError(err)
      logFetch('fetch failed', `${PAGE} recent`, userId, { error: msg })
      setRecentError(msg)
      setRecent(getLocalEmergencies(userId))
    } finally {
      logFetch('loading false', `${PAGE} recent`, userId)
      setRecentLoading(false)
    }
  }, [userId])

  const loadDocuments = useCallback(async () => {
    if (!userId) return
    logFetch('fetch started', `${PAGE} documents`, userId)
    setDocsLoading(true)
    setDocsError(null)
    try {
      if (isDemoUserId(userId)) {
        const demoDocs = JSON.parse(localStorage.getItem(`${DEMO_DOCS_KEY}_${userId}`) || '[]')
        const list = Array.isArray(demoDocs) ? demoDocs : []
        setDocCount(list.length)
        cacheDocumentsSnapshot(list, userId)
        logFetch('fetch success', `${PAGE} documents`, userId, { demo: true })
        return
      }
      const { data, error } = await withTimeout(
        supabase
          .from('documents')
          .select('id, name, doc_type, file_url, file_path, created_at')
          .eq('user_id', userId)
          .order('created_at', { ascending: false }),
        FETCH_TIMEOUT_MS,
        `${PAGE} documents`
      )
      if (error) throw error
      const list = data || []
      setDocCount(list.length)
      cacheDocumentsSnapshot(list, userId)
      logFetch('fetch success', `${PAGE} documents`, userId, { count: list.length })
    } catch (err) {
      const msg = toFetchError(err)
      logFetch('fetch failed', `${PAGE} documents`, userId, { error: msg })
      setDocsError(msg)
      setDocCount(0)
    } finally {
      logFetch('loading false', `${PAGE} documents`, userId)
      setDocsLoading(false)
    }
  }, [userId])

  const loadMedical = useCallback(async () => {
    if (!userId) return
    logFetch('fetch started', `${PAGE} medical`, userId)
    setMedicalLoading(true)
    setMedicalError(null)
    try {
      const profileData = profileRef.current
      if (isDemoUserId(userId)) {
        let healthRecord = null
        try {
          const raw = localStorage.getItem(`${DEMO_HEALTH_KEY}_${userId}`)
          if (raw) healthRecord = JSON.parse(raw)
        } catch {
          healthRecord = null
        }
        const merged = mergeMedicalData(healthRecord, profileData)
        setMedicalHasData(hasMedicalInfo(merged))
        setMedicalBloodGroup(merged.blood_group || '')
        cacheMedicalSnapshot(merged, userId)
        logFetch('fetch success', `${PAGE} medical`, userId, { demo: true })
        return
      }
      const { data, error } = await withTimeout(
        supabase.from('health_records').select('*').eq('user_id', userId).maybeSingle(),
        FETCH_TIMEOUT_MS,
        `${PAGE} medical`
      )
      if (error) throw error
      const merged = mergeMedicalData(data, profileData)
      setMedicalHasData(hasMedicalInfo(merged))
      setMedicalBloodGroup(merged.blood_group || '')
      cacheMedicalSnapshot(merged, userId)
      logFetch('fetch success', `${PAGE} medical`, userId, { hasData: hasMedicalInfo(merged) })
    } catch (err) {
      const msg = toFetchError(err)
      logFetch('fetch failed', `${PAGE} medical`, userId, { error: msg })
      setMedicalError(msg)
      const fallback = mergeMedicalData(null, profileRef.current)
      setMedicalHasData(hasMedicalInfo(fallback))
      setMedicalBloodGroup(fallback.blood_group || '')
    } finally {
      logFetch('loading false', `${PAGE} medical`, userId)
      setMedicalLoading(false)
    }
  }, [userId])

  const loadTrusted = useCallback(async () => {
    if (!userId) return
    logFetch('fetch started', `${PAGE} trusted`, userId)
    setTrustedLoading(true)
    setTrustedError(null)
    try {
      const profileData = profileRef.current
      let contacts
      if (isDemoUserId(userId)) {
        contacts = mergeContactsWithProfileFallback(loadDemoTrustedContacts(userId), profileData)
      } else {
        contacts = await fetchTrustedContacts(userId, profileData)
      }
      setTrustedCount(contacts.length)
      const primary = contacts.find((c) => c.is_primary) || contacts[0]
      setTrustedLabel(primary ? contactFullName(primary) : '')
      cacheTrustedContactsSnapshot(contacts, userId)
      logFetch('fetch success', `${PAGE} trusted`, userId, { count: contacts.length })
    } catch (err) {
      const msg = toFetchError(err)
      logFetch('fetch failed', `${PAGE} trusted`, userId, { error: msg })
      setTrustedError(msg)
      const fallback = mergeContactsWithProfileFallback([], profileRef.current)
      setTrustedCount(fallback.length)
      setTrustedLabel(fallback[0] ? contactFullName(fallback[0]) : '')
    } finally {
      logFetch('loading false', `${PAGE} trusted`, userId)
      setTrustedLoading(false)
    }
  }, [userId])

  useEffect(() => {
    if (!userId) return
    loadRecent()
    loadDocuments()
    loadMedical()
    loadTrusted()
  }, [userId, loadRecent, loadDocuments, loadMedical, loadTrusted])

  useEffect(() => {
    if (!userId || profileLoading) return
    loadMedical()
    loadTrusted()
  }, [userId, profileLoading, profile?.blood_group, profile?.emergency_contact_first_name, loadMedical, loadTrusted])

  useEffect(() => {
    if (!userId || !profile) return
    cacheProfileSnapshot(profile, userId)
  }, [userId, profile])

  useEffect(() => {
    const onSosSent = () => {
      if (isNotificationEnabled('sosUpdates')) loadRecent()
    }
    window.addEventListener('roadsos:sos-sent', onSosSent)
    return () => window.removeEventListener('roadsos:sos-sent', onSosSent)
  }, [loadRecent])

  useEffect(() => {
    const onTrustedChange = () => loadTrusted()
    window.addEventListener(TRUSTED_CONTACTS_CHANGED, onTrustedChange)
    return () => window.removeEventListener(TRUSTED_CONTACTS_CHANGED, onTrustedChange)
  }, [loadTrusted])

  useLoadingSafety(recentLoading, setRecentLoading, `${PAGE} recent`, userId)
  useLoadingSafety(docsLoading, setDocsLoading, `${PAGE} documents`, userId)
  useLoadingSafety(medicalLoading, setMedicalLoading, `${PAGE} medical`, userId)
  useLoadingSafety(trustedLoading, setTrustedLoading, `${PAGE} trusted`, userId)

  const vehicleDesc = (() => {
    if (profileLoading && profile?.has_vehicle == null) return 'Loading…'
    if (!hasVehicle) return 'No vehicle registered'
    if (profile?.vehicle_type) {
      return `${profile.vehicle_type}${profile.vehicle_number ? ` · ${profile.vehicle_number}` : ''}`
    }
    return 'View vehicle details'
  })()

  const medicalDesc = (() => {
    if (medicalLoading) return 'Loading…'
    if (medicalError) return 'No medical info added'
    if (medicalHasData && medicalBloodGroup) return `Blood ${medicalBloodGroup}`
    if (medicalHasData) return 'Medical info saved'
    return 'No medical info added'
  })()

  const documentsDesc = (() => {
    if (docsLoading) return 'Loading…'
    if (docsError) return 'No documents uploaded'
    if (docCount > 0) return `${docCount} uploaded`
    return 'No documents uploaded'
  })()

  const statusCards = [
    { label: 'Vehicle', desc: vehicleDesc, icon: Car, color: 'bg-primary/10 text-primary', action: 'vehicle' },
    { label: 'Medical ID', desc: medicalDesc, icon: HeartPulse, color: 'bg-emergency/10 text-emergency', action: 'medical' },
    { label: 'Documents', desc: documentsDesc, icon: FileText, color: 'bg-accent/10 text-accent', action: 'documents' },
    { label: 'Route Safety', desc: 'Map & safe zones', icon: Route, color: 'bg-warning/10 text-warning', action: 'map' },
  ]

  const handleStatusClick = (action) => {
    if (action === 'vehicle') {
      setVehicleSheet(hasVehicle ? 'details' : 'no-vehicle')
      return
    }
    if (action === 'medical') navigate('/medical')
    if (action === 'documents') navigate('/documents')
    if (action === 'map') navigate('/map')
  }

  const completion = getProfileCompletion(profile)

  const name = profile?.full_name?.split(' ')[0] || 'there'
  const initials = (profile?.full_name || 'U').split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()

  const homeDataLoading =
    Boolean(userId) &&
    (recentLoading || docsLoading || medicalLoading || trustedLoading) &&
    !recentError &&
    !docsError &&
    !medicalError &&
    !trustedError
  const { showLoading: showHomeDataLoader } = useLoadingTimeout(homeDataLoading)

  if (showHomeDataLoader && !recent.length && !docCount && !medicalHasData && trustedCount === 0) {
    return <RoadSosLoadingScreen message="Preparing your safety dashboard…" />
  }

  return (
    <MainLayout>
      <div className="px-5 pt-12 pb-4">
        {/* Profile summary — never blocks page */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-text-secondary">{getGreeting()},</p>
            <h1 className="text-2xl font-bold">
              {profileLoading && !profile?.full_name ? '…' : name}
            </h1>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => navigate('/profile')}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-primary to-accent text-sm font-bold"
          >
            {initials}
          </motion.button>
        </div>

        {profileError && (
          <FetchErrorInline
            className="mt-4"
            message={profileError}
            onRetry={() => refreshProfile()}
          />
        )}

        {!completion.isComplete && !profileError && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={() => navigate('/setup')}
            className="mt-4 flex w-full items-center gap-3 rounded-2xl border border-warning/30 bg-warning/10 px-4 py-3 text-left"
          >
            <Sparkles className="h-5 w-5 shrink-0 text-warning" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold">Complete your profile</p>
              <p className="text-xs text-text-secondary">
                {completion.percent}% · Missing: {completion.missing.slice(0, 3).join(', ')}
                {completion.missing.length > 3 ? '…' : ''}
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-warning" />
          </motion.button>
        )}

        <div className="mt-4 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setEmergencySheetOpen(true)}
            className="rounded-2xl border border-white/[0.08] bg-gradient-to-br from-primary/10 to-card p-4 text-left active:opacity-95"
          >
            <p className="text-xs text-text-secondary flex items-center gap-1">
              <Shield className="h-3 w-3 shrink-0 text-primary" />
              Emergency Information
            </p>
            <p className="mt-1 text-sm font-semibold leading-snug text-primary">
              Available Offline &amp; During SOS
            </p>
            <p className="mt-1 text-[10px] text-text-secondary line-clamp-2">
              Medical ID · Emergency contacts · Documents · Insurance
            </p>
            <p className="mt-2 flex items-center gap-1 text-[10px] font-semibold text-primary">
              View saved details <ChevronRight className="h-3 w-3" />
            </p>
          </button>
          <div className="rounded-2xl border border-white/[0.08] bg-card p-4">
            <p className="text-xs text-text-secondary flex items-center gap-1">
              <MapPin className="h-3 w-3" /> Location
            </p>
            <p className="mt-1 text-sm font-semibold">
              {locLoading && !location
                ? 'Locating…'
                : usingLastKnown
                  ? 'Using last known location'
                  : location && isLive
                    ? '● Live GPS'
                    : locError === 'Location permission denied'
                      ? 'Permission off'
                      : location
                        ? 'GPS active'
                        : 'Tap to refresh'}
            </p>
            {location && ageLabel && (
              <p className="mt-0.5 text-[10px] text-text-secondary">
                Last updated {ageLabel} ago
              </p>
            )}
            {!location && !locLoading && (
              <button type="button" onClick={() => getLocation()} className="mt-1 text-xs text-primary font-medium">
                Enable location
              </button>
            )}
          </div>
        </div>

        {isNotificationEnabled('weatherSafety') && (
          <WeatherSafetyCard
            className="mt-4"
            weather={weather}
            loading={weatherLoading}
            error={weatherError}
            usingFallback={usingFallback}
            onRetry={reloadWeather}
          />
        )}

        <div className="mt-8 flex flex-col items-center">
          <motion.button type="button" whileTap={{ scale: 0.95 }} onClick={() => navigate('/sos')} className="relative">
            <motion.div
              animate={{ scale: [1, 1.08, 1], opacity: [0.4, 0.15, 0.4] }}
              transition={{ duration: 2.5, repeat: Infinity }}
              className="absolute rounded-full bg-emergency/30 blur-xl"
              style={{ inset: '-20px' }}
            />
            <div className="relative flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-b from-emergency to-red-700 shadow-xl shadow-emergency/40">
              <AlertTriangle className="h-12 w-12 text-white" strokeWidth={2} />
            </div>
          </motion.button>
          <p className="mt-4 text-sm font-semibold text-emergency">Emergency SOS</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-text-secondary">
            <span
              className={`h-2 w-2 rounded-full ${
                location && (isLive || usingLastKnown) ? 'bg-success animate-pulse' : 'bg-warning'
              }`}
            />
            {location
              ? usingLastKnown
                ? 'Using last known location'
                : 'Ready — tap to activate'
              : 'Enable location for SOS'}
          </p>
        </div>

        <h2 className="mb-3 mt-8 text-sm font-semibold text-text-secondary">Quick Actions</h2>
        <div className="grid grid-cols-3 gap-3">
          {quickActions.map(({ label, helper, icon: Icon, path, color }) => (
            <motion.button
              key={label}
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => navigate(path)}
              className="flex flex-col items-center rounded-2xl border border-white/[0.08] bg-card p-4 text-center transition active:bg-white/[0.05]"
            >
              <Icon className={`mb-2 h-6 w-6 ${color}`} />
              <span className="text-[11px] font-semibold leading-tight">{label}</span>
              <span className="mt-1 text-[9px] leading-tight text-text-secondary">{helper}</span>
            </motion.button>
          ))}
        </div>

        <h2 className="mb-3 mt-8 text-sm font-semibold text-text-secondary">Status</h2>
        <div className="space-y-2">
          {statusCards.map(({ label, desc, icon: Icon, color, action }) => (
            <motion.button
              key={label}
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={() => handleStatusClick(action)}
              className="flex w-full items-center gap-4 rounded-2xl border border-white/[0.08] bg-card px-4 py-3 text-left"
            >
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${color}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium">{label}</p>
                <p className="text-xs text-text-secondary">{desc}</p>
              </div>
              <ChevronRight className="h-4 w-4 text-text-secondary" />
            </motion.button>
          ))}
        </div>

        {trustedError && (
          <FetchErrorInline className="mt-3" message={trustedError} onRetry={loadTrusted} />
        )}

        <h2 className="mb-3 mt-8 text-sm font-semibold text-text-secondary">Recent Activity</h2>
        {recentLoading ? (
          <div className="rounded-2xl border border-white/[0.08] bg-card p-6 text-center">
            <p className="text-sm text-text-secondary">Loading activity…</p>
          </div>
        ) : recentError ? (
          <div className="space-y-2">
            <FetchErrorInline message={recentError} onRetry={loadRecent} />
            {recent.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-card p-6 text-center">
                <p className="text-sm font-medium">No SOS activity yet</p>
              </div>
            ) : (
              <div className="space-y-2">
                {recent.map((req) => (
                  <div
                    key={req.id}
                    className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-card px-4 py-3"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emergency/10">
                      <AlertTriangle className="h-4 w-4 text-emergency" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="truncate text-sm font-medium capitalize">
                        {req.emergency_type}
                      </p>
                      <p className="text-xs text-text-secondary">
                        {req.severity} · {new Date(req.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : recent.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-card p-6 text-center">
            <p className="text-sm font-medium">No SOS activity yet</p>
            <p className="mt-1 text-sm text-text-secondary">Your emergency requests will appear here.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {recent.map((req) => (
              <div
                key={req.id}
                className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-card px-4 py-3"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emergency/10">
                  <AlertTriangle className="h-4 w-4 text-emergency" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="truncate text-sm font-medium capitalize">
                    {req.emergency_type}
                  </p>
                  <p className="text-xs text-text-secondary">
                    {req.severity} · {new Date(req.created_at).toLocaleString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {vehicleSheet && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60">
          <div className="w-full max-w-[430px] rounded-t-3xl border-t border-white/[0.08] bg-card p-6 pb-safe">
            {vehicleSheet === 'details' ? (
              <>
                <h3 className="text-lg font-bold">Vehicle Details</h3>
                <p className="mt-1 text-sm text-text-secondary">Your registered vehicle</p>
                <div className="mt-4 space-y-0">
                  {[
                    ['Type', profile?.vehicle_type],
                    ['Model', profile?.vehicle_model],
                    ['Number', profile?.vehicle_number],
                    ['Fuel', profile?.fuel_type],
                    ['Insurance', profile?.insurance_provider],
                    ['Policy number', profile?.policy_number],
                    ['Roadside assistance', profile?.roadside_assistance_number],
                  ].map(([label, value]) =>
                    value ? (
                      <div
                        key={label}
                        className="flex items-start justify-between gap-4 border-b border-white/[0.06] py-3 text-sm last:border-0"
                      >
                        <span className="text-text-secondary">{label}</span>
                        <span className="max-w-[60%] text-right font-medium">{value}</span>
                      </div>
                    ) : null
                  )}
                  {!profile?.vehicle_type &&
                    !profile?.vehicle_model &&
                    !profile?.vehicle_number && (
                      <p className="py-4 text-center text-sm text-text-secondary">
                        Vehicle details not filled in yet.
                      </p>
                    )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setVehicleSheet(null)
                    navigate('/profile')
                  }}
                  className="mt-4 w-full rounded-2xl bg-primary py-3 font-semibold text-white"
                >
                  Edit in Profile
                </button>
              </>
            ) : (
              <>
                <div className="flex flex-col items-center text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
                    <Car className="h-7 w-7 text-primary" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold">No vehicle registered</h3>
                  <p className="mt-2 text-sm text-text-secondary">
                    Add your vehicle to unlock roadside assistance and insurance details on Home.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setVehicleSheet(null)
                    navigate('/profile')
                  }}
                  className="mt-6 w-full rounded-2xl bg-primary py-3 font-semibold text-white"
                >
                  Add Vehicle
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setVehicleSheet(null)}
              className="mt-3 w-full py-2 text-sm text-text-secondary"
            >
              Close
            </button>
          </div>
        </div>
      )}

      <EmergencyInfoSheet
        open={emergencySheetOpen}
        onClose={() => setEmergencySheetOpen(false)}
        userId={userId}
      />
    </MainLayout>
  )
}
