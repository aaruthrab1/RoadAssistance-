import { useEffect, useMemo, useRef } from 'react'
import { MapContainer, TileLayer, Marker, Circle, Polyline, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  buildPlacePinHtml,
  buildReportPinHtml,
  buildUserLocationHtml,
  buildDestinationPinHtml,
  pinIconAnchor,
  pinIconSize,
  userLocationIconAnchor,
  userLocationIconSize,
  destinationPinIconAnchor,
  destinationPinIconSize,
} from '../lib/mapMarkers'

const OSM_TILE = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'

const ROUTE_LINE = {
  color: '#4285F4',
  weight: 6,
  opacity: 0.9,
  lineCap: 'round',
  lineJoin: 'round',
}

function createPlaceIcon(categoryId, selected) {
  return L.divIcon({
    className: 'roadsos-leaflet-icon',
    html: buildPlacePinHtml(categoryId, selected),
    iconSize: pinIconSize(selected),
    iconAnchor: pinIconAnchor(selected),
  })
}

function createReportIcon(reportType, selected) {
  return L.divIcon({
    className: 'roadsos-leaflet-icon',
    html: buildReportPinHtml(reportType, selected),
    iconSize: pinIconSize(selected),
    iconAnchor: pinIconAnchor(selected),
  })
}

const userLocationIcon = L.divIcon({
  className: 'roadsos-leaflet-icon',
  html: buildUserLocationHtml(),
  iconSize: userLocationIconSize(),
  iconAnchor: userLocationIconAnchor(),
})

const destinationIcon = L.divIcon({
  className: 'roadsos-leaflet-icon',
  html: buildDestinationPinHtml(),
  iconSize: destinationPinIconSize(),
  iconAnchor: destinationPinIconAnchor(),
})

function MapController({ center, zoom }) {
  const map = useMap()
  useEffect(() => {
    if (center) map.setView(center, zoom, { animate: true })
  }, [center, zoom, map])
  return null
}

function FitRouteBounds({ positions, trigger }) {
  const map = useMap()
  useEffect(() => {
    if (!positions?.length) return
    const bounds = L.latLngBounds(positions)
    map.fitBounds(bounds, { padding: [90, 48], maxZoom: 16, animate: true })
  }, [positions, trigger, map])
  return null
}

function FollowUserPosition({ position, enabled, zoom = 16 }) {
  const map = useMap()
  const prev = useRef(null)
  useEffect(() => {
    if (!enabled || !position) return
    const key = `${position[0].toFixed(5)},${position[1].toFixed(5)}`
    if (prev.current === key) return
    prev.current = key
    map.setView(position, map.getZoom() || zoom, { animate: true })
  }, [position, enabled, zoom, map])
  return null
}

export default function OsmMap({
  center,
  userPosition = null,
  userAccuracy = null,
  places = [],
  reports = [],
  zoom = 14,
  className = 'h-full w-full',
  interactive = true,
  selectedMarker = null,
  onMarkerSelect,
  routeCoordinates = null,
  destinationPosition = null,
  fitRouteTrigger = 0,
  followUser = false,
  followZoom = 16,
}) {
  const placeIcons = useMemo(() => {
    const cache = {}
    return (categoryId, id) => {
      const key = `${categoryId}:${id === selectedMarker?.id && selectedMarker?.type === 'place'}`
      if (!cache[key]) {
        cache[key] = createPlaceIcon(
          categoryId,
          id === selectedMarker?.id && selectedMarker?.type === 'place'
        )
      }
      return cache[key]
    }
  }, [selectedMarker])

  const reportIcons = useMemo(() => {
    const cache = {}
    return (reportType, id) => {
      const key = `${reportType}:${id === selectedMarker?.id && selectedMarker?.type === 'report'}`
      if (!cache[key]) {
        cache[key] = createReportIcon(
          reportType,
          id === selectedMarker?.id && selectedMarker?.type === 'report'
        )
      }
      return cache[key]
    }
  }, [selectedMarker])

  const routePositions = useMemo(() => {
    if (!routeCoordinates?.length) return []
    return routeCoordinates.map(([lat, lng]) => [lat, lng])
  }, [routeCoordinates])

  if (!center) {
    return (
      <div className={`flex items-center justify-center bg-card ${className}`}>
        <p className="text-sm text-text-secondary">Loading map…</p>
      </div>
    )
  }

  return (
    <MapContainer
      center={center}
      zoom={zoom}
      className={className}
      zoomControl={interactive}
      dragging={interactive}
      scrollWheelZoom={interactive}
      style={{ background: '#0f172a' }}
    >
      <TileLayer url={OSM_TILE} attribution={ATTRIBUTION} />
      {!followUser && <MapController center={center} zoom={zoom} />}
      {followUser && userPosition && (
        <FollowUserPosition position={userPosition} enabled={followUser} zoom={followZoom} />
      )}
      {routePositions.length > 0 && (
        <FitRouteBounds positions={routePositions} trigger={fitRouteTrigger} />
      )}

      {routePositions.length > 0 && (
        <Polyline positions={routePositions} pathOptions={ROUTE_LINE} />
      )}

      {userPosition && userAccuracy != null && userAccuracy > 0 && (
        <Circle
          center={userPosition}
          radius={userAccuracy}
          pathOptions={{
            color: '#4285F4',
            fillColor: '#4285F4',
            fillOpacity: 0.12,
            weight: 1,
            opacity: 0.45,
          }}
        />
      )}

      {userPosition && <Marker position={userPosition} icon={userLocationIcon} zIndexOffset={1000} />}

      {destinationPosition && (
        <Marker position={destinationPosition} icon={destinationIcon} zIndexOffset={900} />
      )}

      {places.map((p) => {
        if (p.lat == null || p.lng == null) return null
        const selected = selectedMarker?.type === 'place' && selectedMarker.id === p.id
        return (
          <Marker
            key={p.id}
            position={[p.lat, p.lng]}
            icon={placeIcons(p.categoryId || 'all', p.id)}
            zIndexOffset={selected ? 800 : 0}
            eventHandlers={{
              click: () => onMarkerSelect?.({ type: 'place', id: p.id, item: p }),
            }}
          />
        )
      })}

      {reports.map((r) => {
        if (r.lat == null || r.lng == null) return null
        const selected = selectedMarker?.type === 'report' && selectedMarker.id === r.id
        return (
          <Marker
            key={`report-${r.id}`}
            position={[r.lat, r.lng]}
            icon={reportIcons(r.report_type, r.id)}
            zIndexOffset={selected ? 800 : 100}
            eventHandlers={{
              click: () => onMarkerSelect?.({ type: 'report', id: r.id, item: r }),
            }}
          />
        )
      })}
    </MapContainer>
  )
}

/** Imperative fit — call from parent via ref pattern */
export function getRouteBoundsLatLngs(routeCoordinates, userPosition, destinationPosition) {
  const points = []
  if (routeCoordinates?.length) {
    routeCoordinates.forEach(([lat, lng]) => points.push([lat, lng]))
  }
  if (userPosition) points.push(userPosition)
  if (destinationPosition) points.push(destinationPosition)
  return points
}
