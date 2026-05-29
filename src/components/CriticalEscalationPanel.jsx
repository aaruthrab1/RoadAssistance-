import { useNavigate } from 'react-router-dom'
import { Ambulance, Building2, MapPin, Navigation, Phone, Share2, Shield } from 'lucide-react'
import { getCallUrl } from '../lib/places'
import { buildMapDirectionsPath, destinationFromPlace } from '../lib/routing'
import { EMERGENCY_LINES, getEscalationRecommendation } from '../lib/sosEscalation'

export default function CriticalEscalationPanel({
  kind,
  hospitals = [],
  location,
  shareText,
  onShareLocation,
  contactsAlerted = 0,
}) {
  const navigate = useNavigate()
  const rec = getEscalationRecommendation(kind)
  if (!rec) return null

  const hasLocation = location?.latitude != null && location?.longitude != null

  return (
    <div className="mt-4 rounded-xl border border-emergency/30 bg-emergency/5 p-3">
      <p className="text-xs font-bold uppercase tracking-wide text-emergency">Critical escalation</p>
      <p className="mt-1 text-sm font-semibold">{rec.headline}</p>
      <p className="mt-1 text-xs text-text-secondary">{rec.servicesNote}</p>

      {contactsAlerted > 0 && (
        <p className="mt-2 text-xs text-success">
          {contactsAlerted} trusted contact{contactsAlerted !== 1 ? 's' : ''} alerted with your SOS
          {hasLocation ? ' and location' : ''}.
        </p>
      )}

      {hasLocation && (
        <button
          type="button"
          onClick={onShareLocation}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-card py-2.5 text-xs font-semibold"
        >
          <Share2 className="h-3.5 w-3.5 text-primary" />
          Share location link
        </button>
      )}

      <div className="mt-3 flex gap-2">
        <a
          href={getCallUrl(EMERGENCY_LINES.ambulance)}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emergency py-2.5 text-xs font-semibold text-white"
        >
          <Ambulance className="h-3.5 w-3.5" />
          {rec.ambulanceLabel}
        </a>
        {rec.policeLabel && (
          <a
            href={getCallUrl(EMERGENCY_LINES.police)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary py-2.5 text-xs font-semibold text-white"
          >
            <Shield className="h-3.5 w-3.5" />
            {rec.policeLabel}
          </a>
        )}
      </div>

      {hospitals.length > 0 && (
        <div className="mt-3 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
            Nearest hospitals
          </p>
          {hospitals.map((hospital) => (
            <div
              key={hospital.id}
              className="rounded-xl border border-white/[0.08] bg-card p-3"
            >
              <div className="flex items-start gap-2">
                <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-emergency" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{hospital.name}</p>
                  <p className="text-xs text-text-secondary">
                    {hospital.distanceText} · {hospital.address}
                  </p>
                </div>
              </div>
              <div className="mt-2 flex gap-2">
                {hospital.phone ? (
                  <a
                    href={getCallUrl(hospital.phone)}
                    className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-white/5 py-2 text-xs font-semibold"
                  >
                    <Phone className="h-3 w-3" />
                    Call
                  </a>
                ) : null}
                {hospital.lat != null && hospital.lng != null && (
                  <button
                    type="button"
                    onClick={() => {
                      const dest = destinationFromPlace(hospital)
                      if (dest) navigate(buildMapDirectionsPath(dest))
                    }}
                    className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-primary/15 py-2 text-xs font-semibold text-primary"
                  >
                    <Navigation className="h-3 w-3" />
                    Directions
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {hospitals.length === 0 && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-text-secondary">
          <MapPin className="h-3.5 w-3.5" />
          Enable location to see nearest hospitals.
        </p>
      )}

      {shareText && !hasLocation && (
        <p className="mt-2 text-[10px] text-text-secondary">
          Location not available — share manually once GPS is enabled.
        </p>
      )}
    </div>
  )
}
