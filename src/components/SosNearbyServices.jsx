import { useNavigate } from 'react-router-dom'
import { Navigation, Phone, Share2 } from 'lucide-react'
import { getCallUrl, getWhatsAppUrl } from '../lib/places'
import { buildMapDirectionsPath, destinationFromPlace } from '../lib/routing'
import { getAllMapServiceGroups } from '../lib/sosFlow'

const GROUP_META = Object.fromEntries(
  getAllMapServiceGroups().map((g) => [g.key, g.label])
)

export default function SosNearbyServices({ services = {}, shareText }) {
  const navigate = useNavigate()
  const hasAny = Object.values(services).some((list) => list?.length > 0)
  if (!hasAny) return null

  const shareLocation = () => {
    if (!shareText) return
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="mt-4 space-y-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
        Nearby services
      </p>
      {Object.entries(services).map(([key, places]) => {
        if (!places?.length) return null
        return (
          <div key={key}>
            <p className="mb-1.5 text-xs font-medium text-text-secondary">
              {GROUP_META[key] || key}
            </p>
            <div className="space-y-2">
              {places.map((place) => (
                <div
                  key={place.id}
                  className="rounded-xl border border-white/[0.08] bg-card p-3"
                >
                  <p className="text-sm font-medium">{place.name}</p>
                  <p className="text-xs text-text-secondary">
                    {place.distanceText} · {place.address}
                  </p>
                  <div className="mt-2 flex gap-2">
                    {place.phone ? (
                      <a
                        href={getCallUrl(place.phone)}
                        className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-white/5 py-2 text-xs font-semibold"
                      >
                        <Phone className="h-3 w-3" />
                        Call
                      </a>
                    ) : null}
                    {place.lat != null && place.lng != null && (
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
                    )}
                    {shareText && (
                      <button
                        type="button"
                        onClick={shareLocation}
                        className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-success/10 py-2 text-xs font-semibold text-success"
                      >
                        <Share2 className="h-3 w-3" />
                        Share
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
