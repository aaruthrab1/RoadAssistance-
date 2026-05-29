import { useState, useCallback, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Navigation, MapPinOff, Loader2, AlertCircle, RefreshCw } from 'lucide-react'
import { motion } from 'framer-motion'
import MobileShell from '../components/MobileShell'
import PageHeader from '../components/PageHeader'
import PlaceCard from '../components/PlaceCard'
import BottomSheet from '../components/BottomSheet'
import OsmMap from '../components/OsmMap'
import MapPlaceCallout from '../components/MapPlaceCallout'
import RoutePanel from '../components/RoutePanel'
import NavigationMapControls from '../components/NavigationMapControls'
import { PlaceCardSkeleton } from '../components/Skeleton'
import { usePlacesPage } from '../hooks/usePlacesPage'
import { useInAppNavigation } from '../hooks/useInAppNavigation'

export default function Mechanic() {
  const navigate = useNavigate()
  const [sheetExpanded, setSheetExpanded] = useState(true)
  const [selectedMarker, setSelectedMarker] = useState(null)
  const [fitRouteTrigger, setFitRouteTrigger] = useState(0)

  const {
    mapCenter,
    userPosition,
    location,
    locLoading,
    locError,
    places,
    searching,
    placesError,
    query,
    setQuery,
    runSearch,
    centerOnUser,
    requestLocation,
    getLocation,
  } = usePlacesPage('mechanic')

  const nav = useInAppNavigation({ location, getLocation })

  const handleMarkerSelect = useCallback((marker) => {
    if (nav.isActive) return
    setSelectedMarker((prev) =>
      prev?.type === marker.type && prev?.id === marker.id ? null : marker
    )
  }, [nav.isActive])

  const handlePlaceSelect = useCallback((place) => {
    if (nav.isActive) return
    setSelectedMarker((prev) =>
      prev?.type === 'place' && prev?.id === place.id
        ? null
        : { type: 'place', id: place.id, item: place }
    )
  }, [nav.isActive])

  const handleDirections = useCallback(
    (place) => {
      setSelectedMarker(null)
      setSheetExpanded(false)
      nav.startDirections(place)
    },
    [nav]
  )

  useEffect(() => {
    if (nav.route?.coordinates?.length) {
      setFitRouteTrigger((t) => t + 1)
    }
  }, [nav.route?.coordinates])

  const navUserPosition = nav.activeLocation
    ? [nav.activeLocation.latitude, nav.activeLocation.longitude]
    : userPosition

  const destinationPosition = nav.destination
    ? [nav.destination.lat, nav.destination.lng]
    : null

  const mapCenterEffective =
    nav.isActive && navUserPosition ? navUserPosition : mapCenter

  const showPermissionUI = Boolean(locError && !location && !locLoading)

  return (
    <MobileShell className="flex flex-col">
      <PageHeader title="Find Mechanic" subtitle="Nearby repair · In-app directions" back />

      {showPermissionUI ? (
        <div className="mx-5 flex flex-1 flex-col items-center justify-center rounded-2xl border border-emergency/30 bg-emergency/10 p-8 text-center">
          <MapPinOff className="h-12 w-12 text-emergency" />
          <p className="mt-4 text-lg font-semibold">Location permission denied</p>
          <p className="mt-2 text-sm text-text-secondary">
            {locError || 'Allow location access in your browser to find mechanics near you.'}
          </p>
          <button
            type="button"
            onClick={requestLocation}
            className="mt-6 flex items-center gap-2 rounded-2xl bg-primary px-6 py-3 font-semibold text-white"
          >
            <RefreshCw className="h-4 w-4" />
            Try again
          </button>
          <button type="button" onClick={() => navigate('/home')} className="mt-3 text-sm text-text-secondary">
            Back to Home
          </button>
        </div>
      ) : (
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div className="relative mx-5 mb-2 h-52 shrink-0 overflow-hidden rounded-2xl border border-white/[0.08] bg-card">
            {locLoading ? (
              <div className="flex h-full items-center justify-center gap-2 bg-card">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <span className="text-sm text-text-secondary">Getting GPS…</span>
              </div>
            ) : (
              <>
                <OsmMap
                  center={mapCenterEffective}
                  userPosition={navUserPosition}
                  userAccuracy={nav.activeLocation?.accuracy ?? location?.accuracy}
                  places={places}
                  className="h-full w-full z-0"
                  selectedMarker={nav.isActive ? null : selectedMarker}
                  onMarkerSelect={handleMarkerSelect}
                  routeCoordinates={nav.route?.coordinates}
                  destinationPosition={destinationPosition}
                  fitRouteTrigger={fitRouteTrigger}
                  followUser={nav.mode === 'navigating'}
                  zoom={15}
                />
                <NavigationMapControls
                  visible={nav.isActive}
                  onCenterMe={centerOnUser}
                  onZoomRoute={() => setFitRouteTrigger((t) => t + 1)}
                  onEndNavigation={nav.endNavigation}
                  showEnd={nav.mode === 'navigating'}
                  dockBottom
                />
                {selectedMarker && !nav.isActive && (
                  <div className="absolute inset-x-3 bottom-3 z-[1000]">
                    <MapPlaceCallout
                      item={selectedMarker.item}
                      type={selectedMarker.type}
                      onClose={() => setSelectedMarker(null)}
                      onDirections={handleDirections}
                    />
                  </div>
                )}
              </>
            )}
            {location && !locLoading && !nav.isActive && (
              <button
                type="button"
                onClick={centerOnUser}
                className="absolute bottom-3 right-3 z-[1000] flex h-10 w-10 items-center justify-center rounded-xl bg-primary shadow-lg"
              >
                <Navigation className="h-5 w-5 text-white" />
              </button>
            )}
          </div>

          <div className="mx-5 mb-2 flex gap-2">
            <div className="flex flex-1 items-center gap-2 rounded-2xl border border-white/[0.08] bg-card px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-text-secondary" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && runSearch()}
                placeholder="Search mechanics..."
                className="flex-1 bg-transparent text-sm outline-none"
              />
            </div>
            <button
              type="button"
              onClick={runSearch}
              disabled={searching || !location}
              className="rounded-2xl bg-primary px-4 text-sm font-semibold text-white disabled:opacity-50"
            >
              Go
            </button>
          </div>

          {!nav.isActive && (
            <BottomSheet
              title={searching ? 'Searching...' : `${places.length} mechanics nearby`}
              subtitle={location ? 'Sorted by distance' : 'Waiting for location'}
              expanded={sheetExpanded}
              onToggle={() => setSheetExpanded((e) => !e)}
              className="mx-0 mt-auto flex-1"
            >
              {searching ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4].map((i) => (
                    <PlaceCardSkeleton key={i} />
                  ))}
                </div>
              ) : placesError && places.length === 0 ? (
                <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6 text-center">
                  <AlertCircle className="mx-auto h-8 w-8 text-text-secondary" />
                  <p className="mt-3 text-sm text-text-secondary">{placesError}</p>
                  <button
                    type="button"
                    onClick={runSearch}
                    className="mt-4 rounded-xl bg-primary px-6 py-2 text-sm font-semibold text-white"
                  >
                    Retry search
                  </button>
                </div>
              ) : places.length === 0 ? (
                <div className="py-8 text-center text-sm text-text-secondary">
                  <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
                  <p className="mt-3">Loading mechanics near you...</p>
                </div>
              ) : (
                <div className="space-y-3 pb-4">
                  {places.map((p) => (
                    <motion.div key={p.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
                      <PlaceCard
                        place={p}
                        selected={selectedMarker?.type === 'place' && selectedMarker.id === p.id}
                        onSelect={handlePlaceSelect}
                        onDirections={handleDirections}
                      />
                    </motion.div>
                  ))}
                </div>
              )}
            </BottomSheet>
          )}

          <RoutePanel
            visible={nav.isActive}
            destination={nav.destination}
            route={nav.route}
            mode={nav.mode}
            loading={nav.routeLoading}
            onStartNavigation={nav.startNavigation}
            onClose={nav.closePreview}
            onEndNavigation={nav.endNavigation}
          />
        </div>
      )}
    </MobileShell>
  )
}
