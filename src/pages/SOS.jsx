import { useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import { MapPin, Send, MessageCircle, Share2, Phone, Loader2 } from 'lucide-react'
import MainLayout from '../components/MainLayout'
import SosConfirmationCard from '../components/SosConfirmationCard'
import { FetchErrorInline } from '../components/FetchErrorInline'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useGeolocation } from '../hooks/useGeolocation'
import { supabase } from '../lib/supabase'
import { isDemoUserId, addDemoEmergency } from '../lib/demoSession'
import {
  saveLocalEmergency,
  notifySosSent,
  saveLastKnownLocation,
  getLastKnownLocation,
} from '../lib/sosStorage'
import {
  needsAlertConfirmationForSos,
  shouldUseLastKnownFallback,
} from '../lib/appSettings'
import {
  buildSosPayload,
  buildSosShareText,
  resolveEmergencyPhone,
  recordTrustedContactsAlert,
  resolveTrustedContacts,
} from '../lib/sosHelpers'
import { LOCATION_STATUS } from '../lib/sosEta'
import {
  SOS_FLOW_PHASES,
  computeSosEta,
  shouldAutoAlertTrustedContacts,
  getFlowActions,
  fetchSosNearestServices,
  phaseStatusLabel,
  normalizeSosType,
  normalizeSeverity,
} from '../lib/sosFlow'
import { getWhatsAppUrl, getCallUrl } from '../lib/places'
import { withTimeout, logFetch, toFetchError } from '../lib/fetchUtils'
import { writeWithSchemaRetry } from '../lib/supabaseWrite'
import { phoneDigits } from '../lib/trustedContactsUtils'
import { savePendingSosRequest } from '../lib/pendingSosSync'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import RoadSosLoadingScreen from '../components/RoadSosLoadingScreen'
import { useLoadingTimeout } from '../hooks/useLoadingTimeout'

const PAGE = 'SOS'
const emergencyTypes = ['Breakdown', 'Accident', 'Flat Tyre', 'Fuel', 'Medical', 'Other']
const severities = ['Minor', 'Moderate', 'Critical']

function pause(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

export default function SOS() {
  const { user, profile } = useAuth()
  const { toast } = useToast()
  const { getLocation, location: cachedLocation } = useGeolocation()
  const isOnline = useOnlineStatus()

  const [emergencyType, setEmergencyType] = useState('Breakdown')
  const [severity, setSeverity] = useState('Moderate')
  const [note, setNote] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState(null)
  const [coords, setCoords] = useState(null)
  const [flowPhase, setFlowPhase] = useState(SOS_FLOW_PHASES.IDLE)
  const [statusLine, setStatusLine] = useState('')
  const [confirmation, setConfirmation] = useState(null)

  const activeCoords = coords || cachedLocation

  const tryGetLocation = useCallback(async () => {
    if (activeCoords) return activeCoords
    try {
      const c = await getLocation()
      setCoords(c)
      saveLastKnownLocation(c)
      return c
    } catch {
      return getLastKnownLocation()
    }
  }, [activeCoords, getLocation])

  const resolveLocationForSos = async () => {
    setFlowPhase(SOS_FLOW_PHASES.GETTING_LOCATION)
    setStatusLine('Getting location...')
    try {
      const fresh = await getLocation()
      saveLastKnownLocation(fresh)
      setCoords(fresh)
      setFlowPhase(SOS_FLOW_PHASES.LOCATION_CAPTURED)
      setStatusLine('Location captured')
      await pause(350)
      return { location: fresh, locationStatus: LOCATION_STATUS.CAPTURED }
    } catch {
      if (!shouldUseLastKnownFallback()) {
        await pause(200)
        return { location: null, locationStatus: LOCATION_STATUS.NONE }
      }
      const last = getLastKnownLocation() || cachedLocation
      if (last?.latitude != null && last?.longitude != null) {
        setStatusLine('Using last known location.')
        await pause(350)
        return {
          location: { latitude: last.latitude, longitude: last.longitude },
          locationStatus: LOCATION_STATUS.LAST_KNOWN,
        }
      }
      await pause(200)
      return { location: null, locationStatus: LOCATION_STATUS.NONE }
    }
  }

  const sendSOS = async () => {
    if (!user) {
      toast('Please sign in first', 'error')
      return
    }

    setSending(true)
    setSendError(null)
    setConfirmation(null)
    logFetch('fetch started', `${PAGE} send`, user.id, { emergencyType, severity })

    let location = null
    let locationStatus = LOCATION_STATUS.NONE

    try {
      ;({ location, locationStatus } = await resolveLocationForSos())

      setFlowPhase(SOS_FLOW_PHASES.SENDING)
      setStatusLine('Sending SOS...')

      const eta = computeSosEta(emergencyType, severity)
      const payload = buildSosPayload({
        userId: user.id,
        emergencyType,
        severity,
        note,
        location,
        locationStatus,
        trustedContactsAlerted: 0,
      })

      let savedLocally = false
      let networkError = null
      const offline = !isOnline

      if (offline && !isDemoUserId(user.id)) {
        savePendingSosRequest(user.id, payload)
        saveLocalEmergency(user.id, payload)
        savedLocally = true
        networkError = 'You are offline. SOS will sync when you are back online.'
        logFetch('fetch queued (offline)', `${PAGE} send`, user.id)
      } else {
        try {
          if (isDemoUserId(user.id)) {
            addDemoEmergency(user.id, payload)
            logFetch('fetch success', `${PAGE} send (demo)`, user.id)
          } else {
            await withTimeout(
              writeWithSchemaRetry(
                (body) => supabase.from('emergency_requests').insert(body),
                payload,
                { table: 'emergency_requests' }
              ),
              undefined,
              `${PAGE} insert`
            )
            logFetch('fetch success', `${PAGE} send`, user.id)
          }
        } catch (err) {
          const msg = toFetchError(err)
          if (!isDemoUserId(user.id)) {
            savePendingSosRequest(user.id, payload)
          }
          saveLocalEmergency(user.id, payload)
          savedLocally = true
          networkError = msg
          logFetch('fetch failed (saved locally)', `${PAGE} send`, user.id, { error: msg })
        }
      }

      setFlowPhase(SOS_FLOW_PHASES.CREATING)
      setStatusLine('Creating assistance request...')

      let circle = []
      try {
        circle = await resolveTrustedContacts(user.id, profile)
      } catch {
        circle = []
      }

      const type = normalizeSosType(emergencyType)
      const sev = normalizeSeverity(severity)
      const includeMedicalId = type === 'medical' && sev === 'critical'

      const shareText = buildSosShareText({
        profile,
        contacts: circle,
        emergencyType,
        severity,
        note,
        location,
        includeMedicalId,
      })

      let userConfirmedOther = false
      if (needsAlertConfirmationForSos(emergencyType, severity, profile)) {
        userConfirmedOther = window.confirm(
          'Alert your trusted contacts about this SOS?'
        )
      }

      const autoAlert = shouldAutoAlertTrustedContacts(emergencyType, severity, profile, {
        userConfirmedOther,
      })
      const alertResult = autoAlert
        ? recordTrustedContactsAlert(circle)
        : { count: 0, alertedContacts: [], primary: null }
      const contactsAlerted = alertResult.count

      if (contactsAlerted > 0) {
        payload.trusted_contacts_alerted = contactsAlerted
      }

      const nearestServices = fetchSosNearestServices(emergencyType, severity, location, profile)
      const hasServices = nearestServices.length > 0
      const flowActions = getFlowActions(emergencyType, severity, profile, {
        userConfirmedOther,
      })
      const hasLocation = locationStatus !== LOCATION_STATUS.NONE

      const showAmbulance = flowActions.some((a) =>
        a.toLowerCase().includes('ambulance')
      )
      const showPolice = flowActions.some((a) =>
        a.toLowerCase().includes('police')
      )

      setConfirmation({
        emergencyType,
        severity,
        locationStatus,
        location,
        responseTimeLabel: eta.responseTimeLabel,
        etaLabel: payload.eta_label,
        flowActions,
        trustedCount: circle.filter((c) => phoneDigits(c.phone)).length,
        contactsAlerted,
        alertedContacts: alertResult.alertedContacts,
        primaryContact: alertResult.primary,
        autoAlert,
        shareText,
        savedLocally,
        nearestServices,
        showAmbulance,
        showPolice,
      })

      setFlowPhase(SOS_FLOW_PHASES.ACTIVE)
      setStatusLine('SOS Active')
      setNote('')
      notifySosSent()

      if (savedLocally) {
        const offlineMsg = offline
          ? 'You are offline. SOS saved and will sync when you are back online.'
          : 'Network unavailable. SOS saved locally and will sync when possible.'
        setSendError(`${offlineMsg}${networkError && !offline ? `\n\n${networkError}` : ''}`)
        toast(offlineMsg, 'error')
      } else {
        toast('SOS sent successfully', 'success')
      }
    } catch (err) {
      const msg = toFetchError(err)
      logFetch('fetch failed', `${PAGE} send`, user?.id, { error: msg })
      setSendError(msg)
      toast(msg, 'error')
      setFlowPhase(SOS_FLOW_PHASES.IDLE)
      setStatusLine('')
    } finally {
      logFetch('loading false', `${PAGE} send`, user?.id)
      setSending(false)
    }
  }

  const shareConfirmationLocation = async () => {
    if (!confirmation?.shareText) return
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(confirmation.shareText)
        toast('SOS details copied to clipboard', 'success')
        return
      }
    } catch {
      /* fall through */
    }
    toast('Could not copy — use Share Live Location below', 'info')
  }

  const shareLocation = async () => {
    const location = await tryGetLocation()
    const circle = user?.id ? await resolveTrustedContacts(user.id, profile) : []
    const text = buildSosShareText({
      profile,
      contacts: circle,
      emergencyType,
      severity,
      note,
      location,
    })
    const phone = await resolveEmergencyPhone(user?.id, profile)
    if (phone) {
      window.open(getWhatsAppUrl(phone, text), '_blank')
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank')
    }
  }

  const whatsappShare = shareLocation

  const callEmergency = async () => {
    const phone = await resolveEmergencyPhone(user?.id, profile)
    if (!phone) {
      toast('No emergency contact added.', 'error')
      return
    }
    window.location.href = getCallUrl(phone)
  }

  const sosButtonSubtext = phaseStatusLabel(flowPhase)
  const mainButtonLabel =
    flowPhase !== SOS_FLOW_PHASES.IDLE && sending
      ? phaseStatusLabel(flowPhase)
      : 'Send Emergency SOS'

  const sosRequestLoading =
    sending && flowPhase !== SOS_FLOW_PHASES.IDLE && flowPhase !== SOS_FLOW_PHASES.ACTIVE
  const { showLoading: showSosRequestLoader } = useLoadingTimeout(sosRequestLoading)

  return (
    <MainLayout>
      {showSosRequestLoader && (
        <div className="fixed inset-0 z-[1200]">
          <RoadSosLoadingScreen
            embedded
            message={statusLine || 'Getting emergency details ready…'}
          />
        </div>
      )}
      <div className="flex flex-col items-center px-5 pt-10 pb-6">
        <h1 className="text-xl font-bold">Emergency SOS</h1>
        <p className="mt-1 text-sm text-text-secondary">Help arrives faster with your details</p>

        {sendError && (
          <FetchErrorInline className="mt-4 w-full" message={sendError} onRetry={sendSOS} />
        )}

        <div className="relative mt-10 mb-4">
          <motion.div
            animate={{ scale: [1, 1.15, 1], opacity: [0.5, 0.2, 0.5] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="absolute rounded-full bg-emergency/25"
            style={{ inset: '-24px' }}
          />
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={sendSOS}
            disabled={sending}
            className="relative flex h-44 w-44 items-center justify-center rounded-full bg-gradient-to-b from-emergency to-red-800 shadow-2xl shadow-emergency/50 disabled:opacity-70"
          >
            <span className="text-center">
              {sending && flowPhase !== SOS_FLOW_PHASES.ACTIVE ? (
                <Loader2 className="mx-auto h-10 w-10 animate-spin text-white" />
              ) : (
                <span className="block text-3xl font-black text-white">SOS</span>
              )}
              <span className="mt-1 block px-3 text-[10px] font-semibold uppercase leading-tight tracking-wide text-white/80">
                {sosButtonSubtext}
              </span>
            </span>
          </motion.button>
        </div>

        {statusLine && sending && (
          <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-primary">
            <Loader2 className="h-3 w-3 animate-spin" />
            {statusLine}
          </p>
        )}

        {!sending && activeCoords && !confirmation && (
          <p className="mb-4 flex items-center gap-1 text-xs text-success">
            <MapPin className="h-3 w-3" /> Location ready
          </p>
        )}

        {confirmation && (
          <SosConfirmationCard
            confirmation={confirmation}
            onShareLocation={shareConfirmationLocation}
          />
        )}

        <p className="mb-2 w-full text-left text-xs font-semibold uppercase tracking-wide text-text-secondary">
          Severity
        </p>
        <div className="mb-4 flex w-full gap-2">
          {severities.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSeverity(s)}
              disabled={sending}
              className={`flex-1 rounded-xl py-2.5 text-sm font-semibold disabled:opacity-50 ${
                severity === s
                  ? s === 'Critical'
                    ? 'bg-emergency text-white'
                    : s === 'Moderate'
                      ? 'bg-warning/20 text-warning ring-1 ring-warning/40'
                      : 'bg-success/20 text-success ring-1 ring-success/40'
                  : 'bg-white/5 text-text-secondary'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <p className="mb-2 w-full text-left text-xs font-semibold uppercase tracking-wide text-text-secondary">
          Emergency type
        </p>
        <div className="mb-4 flex w-full flex-wrap gap-2">
          {emergencyTypes.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setEmergencyType(t)}
              disabled={sending}
              className={`rounded-full px-4 py-2 text-sm font-medium disabled:opacity-50 ${
                emergencyType === t
                  ? 'bg-primary text-white'
                  : 'border border-white/[0.08] bg-card text-text-secondary'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="mb-6 w-full">
          <label className="mb-2 block text-xs font-semibold uppercase text-text-secondary">
            Optional note
          </label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            disabled={sending}
            placeholder="Describe your situation..."
            className="w-full resize-none rounded-2xl border border-white/[0.08] bg-card px-4 py-3 text-sm outline-none disabled:opacity-50"
          />
        </div>

        <div className="w-full space-y-3">
          <button
            type="button"
            onClick={sendSOS}
            disabled={sending}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emergency py-4 font-semibold text-white disabled:opacity-60"
          >
            {sending && flowPhase !== SOS_FLOW_PHASES.ACTIVE ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Send className="h-5 w-5" />
            )}
            {mainButtonLabel}
          </button>
          <button
            type="button"
            onClick={callEmergency}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/[0.08] bg-card py-4 font-medium"
          >
            <Phone className="h-5 w-5 text-emergency" /> Call Emergency Contact
          </button>
          <button
            type="button"
            onClick={shareLocation}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/[0.08] bg-card py-4 font-medium"
          >
            <Share2 className="h-5 w-5 text-primary" /> Share Live Location
          </button>
          <button
            type="button"
            onClick={whatsappShare}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/[0.08] bg-card py-4 font-medium"
          >
            <MessageCircle className="h-5 w-5 text-success" /> WhatsApp Share
          </button>
        </div>
      </div>
    </MainLayout>
  )
}
