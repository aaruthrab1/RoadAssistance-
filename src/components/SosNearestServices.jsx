import { useNavigate } from 'react-router-dom'
import { Navigation, Phone } from 'lucide-react'
import { getCallUrl } from '../lib/places'
import { buildMapDirectionsPath, destinationFromPlace } from '../lib/routing'

export default function SosNearestServices({ services = [] }) {
  const navigate = useNavigate()
  if (!services?.length) return null

  return (
    <div className="mt-4 space-y-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
        Nearby services
      </p>
      {services.map(({ serviceLabel, place }) => {
        if (!place) return null
        const hasCoords = place.lat != null && place.lng != null
        const hasPhone = Boolean(place.phone)

        return (
          <div
            key={`${serviceLabel}-${place.name}`}
            className="rounded-xl border border-white/[0.08] bg-card p-3"
          >
            <p className="text-xs text-text-secondary">{serviceLabel}</p>
            <p className="text-sm font-medium">
              {place.name}
              {place.distanceText ? `, ${place.distanceText}` : ''}
            </p>
            {(hasPhone || hasCoords) && (
              <div className="mt-2 flex gap-2">
                {hasPhone ? (
                  <a
                    href={getCallUrl(place.phone)}
                    className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-white/5 py-2 text-xs font-semibold"
                  >
                    <Phone className="h-3 w-3" />
                    Call
                  </a>
                ) : null}
                {hasCoords ? (
                  <button
                    type="button"
                    onClick={() => {
                      const dest = destinationFromPlace(place)
                      if (dest) navigate(buildMapDirectionsPath(dest))
                    }}
                    className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-primary/15 py-2 text-xs font-semibold text-primary"
                  >
                    <Navigation className="h-3 w-3" />
                    Directions
                  </button>
                ) : null}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
