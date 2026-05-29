import { MapPin, Phone, Navigation, Star } from 'lucide-react'
import { getCallUrl } from '../lib/places'
import { getPlaceMarkerStyle } from '../lib/mapMarkers'

export default function PlaceCard({ place, selected = false, onSelect, onDirections }) {
  const hasCoords = place.lat != null && place.lng != null
  const markerStyle = getPlaceMarkerStyle(place.categoryId)

  return (
    <button
      type="button"
      onClick={() => onSelect?.(place)}
      className={`w-full rounded-2xl border p-4 text-left transition-all ${
        selected
          ? 'border-primary/50 bg-primary/5 ring-1 ring-primary/30'
          : 'border-white/[0.08] bg-gradient-to-br from-card to-white/[0.02]'
      }`}
    >
      <div className="flex gap-3">
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-md"
          style={{ backgroundColor: markerStyle.color }}
        >
          <MapPin className="h-5 w-5 text-white" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{place.name}</p>
          <p className="text-xs text-text-secondary">
            {place.category} · {place.distanceText}
          </p>
          {place.address && (
            <p className="mt-0.5 line-clamp-2 text-xs text-text-secondary/80">{place.address}</p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span
              className="rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white"
              style={{ backgroundColor: markerStyle.color }}
            >
              {place.category || markerStyle.label}
            </span>
            {place.rating != null && (
              <span className="flex items-center gap-0.5 text-xs text-warning">
                <Star className="h-3 w-3 fill-warning" />
                {place.rating}
              </span>
            )}
            {place.open !== undefined && (
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                  place.open ? 'bg-success/20 text-success' : 'bg-white/10 text-text-secondary'
                }`}
              >
                {place.open ? 'Available' : 'Closed'}
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="mt-3 flex gap-2" onClick={(e) => e.stopPropagation()}>
        {place.phone ? (
          <a
            href={getCallUrl(place.phone)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/5 py-2.5 text-xs font-semibold"
          >
            <Phone className="h-3.5 w-3.5" />
            Call
          </a>
        ) : (
          <span className="flex flex-1 items-center justify-center rounded-xl bg-white/5 py-2.5 text-xs text-text-secondary">
            Phone N/A
          </span>
        )}
        <button
          type="button"
          disabled={!hasCoords || !onDirections}
          onClick={() => hasCoords && onDirections?.(place)}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary py-2.5 text-xs font-semibold text-white disabled:opacity-40"
        >
          <Navigation className="h-3.5 w-3.5" />
          Directions
        </button>
      </div>
    </button>
  )
}
