import { Phone, Navigation, X } from 'lucide-react'
import { getCallUrl } from '../lib/places'
import { getPlaceMarkerStyle, getReportMarkerStyle } from '../lib/mapMarkers'

export default function MapPlaceCallout({ item, type = 'place', onClose, onDirections }) {
  if (!item) return null

  const isReport = type === 'report'
  const style = isReport
    ? getReportMarkerStyle(item.report_type)
    : getPlaceMarkerStyle(item.categoryId)
  const name = isReport ? item.title || item.typeLabel || style.label : item.name
  const distance = item.distanceText || ''
  const hasCoords = item.lat != null && item.lng != null
  const phone = item.phone

  return (
    <div className="roadsos-map-callout pointer-events-auto">
      <div className="rounded-2xl border border-white/[0.12] bg-card/95 p-4 shadow-2xl backdrop-blur-xl">
        <div className="flex items-start gap-3">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white shadow-md"
            style={{ backgroundColor: style.color }}
          >
            {style.label.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold leading-snug">{name}</p>
              <button
                type="button"
                onClick={onClose}
                className="shrink-0 rounded-lg p-1 text-text-secondary hover:bg-white/5"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {distance && <p className="mt-0.5 text-xs text-text-secondary">{distance} away</p>}
            <span
              className="mt-2 inline-block rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white"
              style={{ backgroundColor: style.color }}
            >
              {isReport ? item.typeLabel || style.label : item.category || style.label}
            </span>
            {!isReport && item.address && (
              <p className="mt-1.5 line-clamp-2 text-xs text-text-secondary">{item.address}</p>
            )}
            {isReport && item.description && (
              <p className="mt-1.5 line-clamp-2 text-xs text-text-secondary">{item.description}</p>
            )}
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          {phone ? (
            <a
              href={getCallUrl(phone)}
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
            onClick={() => hasCoords && onDirections?.(item)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary py-2.5 text-xs font-semibold text-white disabled:opacity-40"
          >
            <Navigation className="h-3.5 w-3.5" />
            Directions
          </button>
        </div>
      </div>
    </div>
  )
}
