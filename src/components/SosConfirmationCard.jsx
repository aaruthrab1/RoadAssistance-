import { Link } from 'react-router-dom'
import { CheckCircle2, Clock, Share2, Ambulance, Shield } from 'lucide-react'
import { locationStatusLabel } from '../lib/sosEta'
import { EMERGENCY_LINES } from '../lib/sosFlow'
import { getCallUrl } from '../lib/places'
import SosNearestServices from './SosNearestServices'

export default function SosConfirmationCard({
  confirmation,
  onShareLocation,
}) {
  const {
    emergencyType,
    severity,
    locationStatus,
    location,
    responseTimeLabel,
    flowActions,
    contactsAlerted,
    alertedContacts,
    primaryContact,
    autoAlert,
    shareText,
    savedLocally,
    nearestServices,
    showAmbulance,
    showPolice,
  } = confirmation

  return (
    <div className="mb-6 w-full rounded-2xl border border-success/30 bg-success/5 p-4">
      <h2 className="text-lg font-bold text-success">SOS Sent Successfully</h2>

      <div className="mt-3 space-y-2 text-sm">
        <div className="flex justify-between gap-2">
          <span className="text-text-secondary">Emergency Type</span>
          <span className="font-medium">{emergencyType}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-text-secondary">Severity</span>
          <span className="font-medium capitalize">{severity}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-text-secondary">Location Status</span>
          <span className="font-medium">{locationStatusLabel(locationStatus)}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-text-secondary">Request Status</span>
          <span className="rounded-md bg-success/20 px-2 py-0.5 text-xs font-bold uppercase text-success">
            Active
          </span>
        </div>
        <div className="flex items-start justify-between gap-2">
          <span className="flex shrink-0 items-center gap-1 text-text-secondary">
            <Clock className="h-3.5 w-3.5" /> Estimated Response Time
          </span>
          <span className="text-right font-semibold text-primary">{responseTimeLabel}</span>
        </div>
      </div>

      {savedLocally && (
        <p className="mt-3 rounded-xl bg-warning/10 px-3 py-2 text-xs text-warning">
          Network unavailable. SOS saved locally.
        </p>
      )}

      {flowActions?.length > 0 && (
        <div className="mt-4 rounded-xl border border-white/[0.08] bg-card/60 p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-secondary">
            Assistance status
          </p>
          <ul className="space-y-1.5">
            {flowActions.map((action) => (
              <li key={action} className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" />
                {action}
              </li>
            ))}
          </ul>
        </div>
      )}

      {(showAmbulance || showPolice) && (
        <div className="mt-3 flex gap-2">
          {showAmbulance && (
            <a
              href={getCallUrl(EMERGENCY_LINES.ambulance)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emergency py-2.5 text-xs font-semibold text-white"
            >
              <Ambulance className="h-3.5 w-3.5" />
              Ambulance assistance requested
            </a>
          )}
          {showPolice && (
            <a
              href={getCallUrl(EMERGENCY_LINES.police)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary py-2.5 text-xs font-semibold text-white"
            >
              <Shield className="h-3.5 w-3.5" />
              Police assistance requested
            </a>
          )}
        </div>
      )}

      {location?.latitude != null && (
        <button
          type="button"
          onClick={onShareLocation}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-card py-2.5 text-xs font-semibold"
        >
          <Share2 className="h-3.5 w-3.5 text-primary" />
          Share location
        </button>
      )}

      <SosNearestServices services={nearestServices} location={location} />

      {contactsAlerted > 0 ? (
        <div className="mt-4 rounded-xl border border-white/[0.08] bg-card/60 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-success">
            Trusted contacts alerted
          </p>
          <p className="mt-1 text-sm font-medium">
            {contactsAlerted} contact{contactsAlerted !== 1 ? 's' : ''} notified
          </p>
          {primaryContact?.fullName && (
            <p className="mt-1 text-xs text-text-secondary">
              Primary contact: {primaryContact.fullName}
            </p>
          )}
          {alertedContacts?.length > 0 && (
            <ul className="mt-3 space-y-2 border-t border-white/[0.06] pt-3">
              {alertedContacts.map(({ contact, fullName, relationship, isPrimary }) => (
                <li key={contact.id || fullName} className="text-sm">
                  <p className="font-medium">{fullName}</p>
                  <p className="text-xs text-text-secondary">
                    {relationship}
                    {isPrimary ? ' · Primary' : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : autoAlert ? (
        <p className="mt-4 rounded-xl border border-white/[0.08] bg-card px-3 py-2.5 text-xs text-text-secondary">
          No trusted contact added.{' '}
          <Link to="/trusted-circle" className="font-semibold text-primary">
            Add one from Trusted Circle
          </Link>
          .
        </p>
      ) : null}
    </div>
  )
}
