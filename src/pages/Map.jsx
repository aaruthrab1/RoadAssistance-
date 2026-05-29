import { useEffect, useState, useCallback, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, Navigation, Loader2, AlertCircle, MapPinOff, RefreshCw } from 'lucide-react'
import MainLayout from '../components/MainLayout'
import PlaceCard from '../components/PlaceCard'
import BottomSheet from '../components/BottomSheet'
import OsmMap from '../components/OsmMap'
import MapPlaceCallout from '../components/MapPlaceCallout'
import RoutePanel from '../components/RoutePanel'
import NavigationMapControls from '../components/NavigationMapControls'
import { FetchErrorInline } from '../components/FetchErrorInline'
import RoadSosLoadingScreen from '../components/RoadSosLoadingScreen'
import { useLoadingTimeout } from '../hooks/useLoadingTimeout'
import { PlaceCardSkeleton } from '../components/Skeleton'
import { useAuth } from '../context/AuthContext'
import { usePlacesPage } from '../hooks/usePlacesPage'
import { useInAppNavigation } from '../hooks/useInAppNavigation'
import { useWeather } from '../hooks/useWeather'
import { useCommunityReports } from '../hooks/useCommunityReports'
import WeatherSafetyCard from '../components/WeatherSafetyCard'
import { isNotificationEnabled } from '../lib/appSettings'
import { filterNearbyReports } from '../lib/communityReports'
import { getPlaceMarkerStyle } from '../lib/mapMarkers'

export default function MapPage() {
  const { profile } = useAuth()
  const [searchParams] = useSearchParams()
  const initialCat = searchParams.get('category') || 'all'
  const [sheetExpanded, setSheetExpanded] = useState(true)
  const [selectedMarker, setSelectedMarker] = useState(null)
  const [fitRouteTrigger, setFitRouteTrigger] = useState(0)
  const destHandled = useRef(false)

  const {
    mapCenter,
    userPosition,
    location,
    locLoading,
    locError,
    usingFallbackLocation,
    category,
    setCategory,
    places,
    searching,
    placesError,
    query,
    setQuery,
    runSearch,
    centerOnUser,
    requestLocation,
    getLocation,
    categories,
    defaultCityLabel,
  } = usePlacesPage(initialCat, { profile })

  const nav = useInAppNavigation({ location, getLocation })

  const { weather, loading: weatherLoading, error: weatherError, usingFallback, reload: reloadWeather } =
    useWeather({ location: nav.activeLocation || location, locLoading })

  const { reports: communityReports } = useCommunityReports(location)
  const mapReports = filterNearbyReports(
    communityReports,
    location?.latitude ?? mapCenter?.[0],
    location?.longitude ?? mapCenter?.[1]
  )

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
    (item) => {
      setSelectedMarker(null)
      setSheetExpanded(false)
      nav.startDirections(item)
    },
    [nav]
  )

  useEffect(() => {
    const cat = searchParams.get('category')
    if (cat && categories[cat]) setCategory(cat)
  }, [searchParams, categories, setCategory])

  useEffect(() => {
    if (nav.isActive) return
    setSelectedMarker(null)
  }, [category, nav.isActive])

  useEffect(() => {
    if (nav.route?.coordinates?.length) {
      setFitRouteTrigger((t) => t + 1)
    }
  }, [nav.route?.coordinates])

  const { startDirections } = nav

  useEffect(() => {
    const lat = parseFloat(searchParams.get('destLat'))
    const lng = parseFloat(searchParams.get('destLng'))
    const name = searchParams.get('destName')
    if (destHandled.current || Number.isNaN(lat) || Number.isNaN(lng)) return
    if (locLoading) return
    destHandled.current = true
    startDirections({
      lat,
      lng,
      name: name || 'Destination',
      categoryId: searchParams.get('category') || null,
    })
  }, [searchParams, locLoading, startDirections])

  const navUserPosition = nav.activeLocation
    ? [nav.activeLocation.latitude, nav.activeLocation.longitude]
    : userPosition

  const destinationPosition = nav.destination
    ? [nav.destination.lat, nav.destination.lng]
    : null

  const mapCenterEffective =
    nav.isActive && navUserPosition
      ? navUserPosition
      : mapCenter

  const handleCenterMe = async () => {
    await centerOnUser()
    if (navUserPosition) {
      /* FollowUser handles during nav */
    }
  }

  const handleZoomRoute = () => {
    setFitRouteTrigger((t) => t + 1)
  }

  const showLocationDenied = Boolean(locError && !location && !locLoading)
  const mapBootLoading = locLoading && !mapCenter && !userPosition
  const { showLoading: showMapBootLoader } = useLoadingTimeout(mapBootLoading)

  return (
    <MainLayout>
      <div className="relative flex h-[calc(100dvh-5rem)] flex-col">
        <div className="absolute inset-x-0 top-0 z-10 px-4 pt-12">
          <h1 className="text-xl font-bold">Safe Zones</h1>
          <p className="text-xs text-text-secondary">
            OpenStreetMap · {usingFallbackLocation ? `demo places near ${defaultCityLabel}` : 'in-app navigation'}
          </p>
          <div className="mt-3 flex gap-2">
            <div className="flex flex-1 items-center gap-2 rounded-2xl border border-white/[0.08] bg-card/95 px-4 py-3 backdrop-blur-xl">
              <Search className="h-4 w-4 text-text-secondary" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && runSearch()}
                placeholder="Search nearby..."
                className="flex-1 bg-transparent text-sm outline-none"
              />
            </div>
            {!nav.isActive && (
              <button
                type="button"
                onClick={centerOnUser}
                disabled={locLoading}
                className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary shadow-lg disabled:opacity-60"
              >
                {locLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-white" />
                ) : (
                  <Navigation className="h-5 w-5 text-white" />
                )}
              </button>
            )}
          </div>
          {!nav.isActive && isNotificationEnabled('weatherSafety') && (
            <WeatherSafetyCard
              className="mt-3"
              compact
              weather={weather}
              loading={weatherLoading}
              error={weatherError}
              usingFallback={usingFallback}
              onRetry={reloadWeather}
            />
          )}
        </div>

        {showLocationDenied && !nav.isActive && (
          <div className="absolute inset-x-4 top-[11.5rem] z-[500] rounded-2xl border border-warning/30 bg-warning/10 p-3 backdrop-blur-md">
            <div className="flex items-start gap-2">
              <MapPinOff className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-warning">Location permission denied</p>
                <p className="mt-0.5 text-xs text-text-secondary">{locError}</p>
                <p className="mt-1 text-xs text-text-secondary">
                  Showing demo places around {defaultCityLabel}.
                </p>
              </div>
              <button
                type="button"
                onClick={requestLocation}
                className="shrink-0 rounded-lg bg-primary px-2 py-1 text-[10px] font-semibold text-white"
              >
                <RefreshCw className="inline h-3 w-3" /> Retry
              </button>
            </div>
          </div>
        )}

        <div className="absolute inset-0 z-0">
          {showMapBootLoader ? (
            <RoadSosLoadingScreen embedded message="Loading your safety tools…" />
          ) : (
            <>
              <OsmMap
                center={mapCenterEffective}
                userPosition={navUserPosition}
                userAccuracy={nav.activeLocation?.accuracy ?? location?.accuracy}
                places={places}
                reports={mapReports}
                className="h-full w-full"
                selectedMarker={nav.isActive ? null : selectedMarker}
                onMarkerSelect={handleMarkerSelect}
                routeCoordinates={nav.route?.coordinates}
                destinationPosition={destinationPosition}
                fitRouteTrigger={fitRouteTrigger}
                followUser={nav.mode === 'navigating'}
                followZoom={16}
              />
              {selectedMarker && !nav.isActive && (
                <div className="absolute inset-x-4 bottom-[42%] z-[600] max-w-lg mx-auto">
                  <MapPlaceCallout
                    item={selectedMarker.item}
                    type={selectedMarker.type}
                    onClose={() => setSelectedMarker(null)}
                    onDirections={handleDirections}
                  />
                </div>
              )}
              {locLoading && !nav.isActive && (
                <div className="absolute inset-x-0 top-1/2 z-[400] flex justify-center">
                  <span className="rounded-full bg-card/90 px-4 py-2 text-xs text-text-secondary backdrop-blur">
                    Getting your location…
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        <NavigationMapControls
          visible={nav.isActive}
          onCenterMe={handleCenterMe}
          onZoomRoute={handleZoomRoute}
          onEndNavigation={nav.endNavigation}
          showEnd={nav.mode === 'navigating'}
          dockBottom
          aboveBottomNav
        />

        <RoutePanel
          visible={nav.isActive}
          destination={nav.destination}
          route={nav.route}
          mode={nav.mode}
          loading={nav.routeLoading}
          onStartNavigation={nav.startNavigation}
          onClose={nav.closePreview}
          onEndNavigation={nav.endNavigation}
          aboveBottomNav
        />

        {!nav.isActive && (
          <div className="absolute inset-x-0 bottom-0 z-[1000]">
            <BottomSheet
              title={searching ? 'Searching…' : `${places.length} places nearby`}
              expanded={sheetExpanded}
              onToggle={() => setSheetExpanded((e) => !e)}
            >
              <div className="mb-3 flex gap-2 overflow-x-auto scrollbar-hide">
                {Object.entries(categories).map(([id, c]) => {
                  const dotColor = id === 'all' ? '#64748B' : getPlaceMarkerStyle(id).color
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCategory(id)}
                      className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium ${
                        category === id ? 'bg-primary text-white' : 'bg-white/5 text-text-secondary'
                      }`}
                    >
                      <span
                        className="inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: category === id ? '#fff' : dotColor }}
                      />
                      {c.label}
                    </button>
                  )
                })}
              </div>
              {searching ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <PlaceCardSkeleton key={i} />
                  ))}
                </div>
              ) : placesError && places.length === 0 ? (
                <FetchErrorInline message={placesError} onRetry={runSearch} />
              ) : places.length === 0 ? (
                <div className="py-6 text-center">
                  <AlertCircle className="mx-auto h-8 w-8 text-text-secondary" />
                  <p className="mt-3 text-sm text-text-secondary">No results — try another category</p>
                  <button type="button" onClick={runSearch} className="mt-3 text-sm font-semibold text-primary">
                    Refresh
                  </button>
                </div>
              ) : (
                <div className="space-y-2 pb-4">
                  {places.map((p) => (
                    <PlaceCard
                      key={p.id}
                      place={p}
                      selected={selectedMarker?.type === 'place' && selectedMarker.id === p.id}
                      onSelect={handlePlaceSelect}
                      onDirections={handleDirections}
                    />
                  ))}
                </div>
              )}
            </BottomSheet>
          </div>
        )}
      </div>
    </MainLayout>
  )
}
