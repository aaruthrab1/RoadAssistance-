import { motion, AnimatePresence } from 'framer-motion'
import { Navigation, Phone, X, ExternalLink, Loader2 } from 'lucide-react'
import { getCallUrl, getDirectionsUrl } from '../lib/places'
import { formatRouteDistance, formatRouteDuration } from '../lib/routing'

export default function RoutePanel({
  visible,
  destination,
  route,
  mode,
  loading,
  onStartNavigation,
  onClose,
  onEndNavigation,
  aboveBottomNav = false,
}) {
  if (!visible || !destination) return null

  const isNavigating = mode === 'navigating'
  const distanceLabel = route ? formatRouteDistance(route.distanceKm) : '—'
  const durationLabel = route ? formatRouteDuration(route.durationMin) : '—'
  const phone = destination.phone

  const openGoogleMaps = () => {
    const url = getDirectionsUrl(destination.lat, destination.lng)
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  return (
    <AnimatePresence>
      <motion.div
        key="route-panel"
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 28, stiffness: 320 }}
        className={`pointer-events-auto absolute inset-x-0 z-[1200] mx-auto w-full max-w-[430px] ${
          aboveBottomNav
            ? 'bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))]'
            : 'bottom-0'
        }`}
      >
        <div className="rounded-t-2xl border border-white/[0.1] border-b-0 bg-card/98 px-4 pb-safe pt-3 shadow-2xl backdrop-blur-xl">
          {loading && (
            <div className="mb-2 flex items-center justify-center gap-2 text-xs text-text-secondary">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
              Updating route…
            </div>
          )}

          {isNavigating ? (
            <>
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                Navigation active
              </p>
              <h2 className="mt-1 text-center text-base font-bold leading-snug">{destination.name}</h2>
              <div className="mt-3 flex justify-center gap-8 text-center text-sm">
                <div>
                  <p className="text-xs text-text-secondary">Distance remaining</p>
                  <p className="font-semibold">{distanceLabel}</p>
                </div>
                <div>
                  <p className="text-xs text-text-secondary">ETA</p>
                  <p className="font-semibold">{durationLabel}</p>
                </div>
              </div>
            </>
          ) : (
            <>
              <h2 className="text-center text-base font-bold leading-snug">{destination.name}</h2>
              <p className="mt-1 text-center text-sm text-text-secondary">{distanceLabel} away</p>
              <p className="mt-0.5 text-center text-sm">
                Estimated time:{' '}
                <span className="font-semibold text-primary">{durationLabel}</span>
              </p>
            </>
          )}

          {route?.warning && (
            <p className="mt-2 rounded-xl bg-warning/10 px-3 py-2 text-xs text-warning">
              {route.warning}
            </p>
          )}

          <div className="mt-3 flex flex-col gap-1.5">
            {!isNavigating ? (
              <button
                type="button"
                onClick={onStartNavigation}
                disabled={!route || loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                <Navigation className="h-4 w-4" />
                Start Navigation
              </button>
            ) : (
              <button
                type="button"
                onClick={onEndNavigation}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emergency py-2.5 text-sm font-semibold text-white"
              >
                End navigation
              </button>
            )}

            <div className="flex gap-1.5">
              {phone ? (
                <a
                  href={getCallUrl(phone)}
                  className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-white/[0.08] bg-white/5 py-2 text-xs font-semibold"
                >
                  <Phone className="h-3.5 w-3.5" />
                  Call
                </a>
              ) : null}
              <button
                type="button"
                onClick={isNavigating ? onEndNavigation : onClose}
                className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-white/[0.08] bg-white/5 py-2 text-xs font-semibold"
              >
                <X className="h-3.5 w-3.5" />
                {isNavigating ? 'Close' : 'Close'}
              </button>
            </div>

            <button
              type="button"
              onClick={openGoogleMaps}
              className="flex w-full items-center justify-center gap-1 py-1.5 text-[11px] font-medium text-text-secondary"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open in Google Maps
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  )
}
