/** Google Maps–style teardrop pins + vector icons for RoadSOS maps */

const PIN_PATH =
  'M20 2C11.16 2 4 9.16 4 18c0 11.5 16 30 16 30s16-18.5 16-30C36 9.16 28.84 2 20 2z'

const ICON_SVG = {
  hospital:
    '<text x="20" y="23" text-anchor="middle" fill="#fff" font-size="14" font-weight="700" font-family="Inter,system-ui,sans-serif">H</text>',
  trauma:
    '<path d="M20 11v14M13 18h14" stroke="#fff" stroke-width="2.5" stroke-linecap="round" fill="none"/>',
  police:
    '<path d="M20 8l5.5 2.4v3.8c0 3.2-2.3 6.2-5.5 7.2-3.2-1-5.5-4-5.5-7.2v-3.8L20 8z" stroke="#fff" stroke-width="1.6" fill="none"/><path d="M20 12v3.5M17.8 13.8h4.4" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>',
  fuel:
    '<path d="M13 10h6v12h-6V10z" stroke="#fff" stroke-width="1.6" fill="none"/><path d="M19 12h2.2l1.8 2.5v7.5H19V12z" stroke="#fff" stroke-width="1.6" fill="none"/><path d="M15.5 13h1.5M15.5 16h1.5" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>',
  atm:
    '<text x="20" y="23.5" text-anchor="middle" fill="#fff" font-size="15" font-weight="700" font-family="Inter,system-ui,sans-serif">₹</text>',
  wrench:
    '<path d="M23.5 12.8a3.4 3.4 0 00-4.6 4.6l-4.2 4.2 2.3 2.3 4.2-4.2a3.4 3.4 0 004.6-4.6l-1.7 1.7-1.1-1.1 1.7-1.7z" stroke="#fff" stroke-width="1.6" fill="none" stroke-linejoin="round"/>',
  tow:
    '<path d="M11 22h8.5v3H11v-3zM19.5 20h2.5l2.5 2.5v2.5h-5V20z" stroke="#fff" stroke-width="1.6" fill="none" stroke-linejoin="round"/><circle cx="14.5" cy="25" r="1.4" fill="#fff"/><circle cx="22" cy="25" r="1.4" fill="#fff"/>',
  ev:
    '<path d="M22 9l-6.5 9.5h4.5l-.8 6.5 6.3-9.5H21l1-6.5z" stroke="#fff" stroke-width="1.6" fill="none" stroke-linejoin="round"/>',
  pharmacy:
    '<path d="M20 11v14M13 18h14" stroke="#fff" stroke-width="2.5" stroke-linecap="round" fill="none"/>',
  default: '<circle cx="20" cy="18" r="3.5" fill="#fff"/>',
  exclamation:
    '<path d="M20 12v6M20 21v.5" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none"/>',
  alert:
    '<path d="M20 10l7 12H13L20 10z" stroke="#fff" stroke-width="1.6" fill="none" stroke-linejoin="round"/><path d="M20 14.5v3M20 19v.5" stroke="#fff" stroke-width="2" stroke-linecap="round"/>',
  barrier:
    '<path d="M12 15h16M12 18h16M12 21h16" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M13.5 13.5l13 10M26.5 13.5l-13 10" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity="0.65"/>',
  triangle:
    '<path d="M20 11l7 12H13L20 11z" stroke="#fff" stroke-width="1.6" fill="none" stroke-linejoin="round"/><path d="M20 15v3.5M20 20v.5" stroke="#fff" stroke-width="2" stroke-linecap="round"/>',
}

export const PLACE_MARKER_STYLES = {
  hospital: { color: '#EA4335', icon: 'hospital', label: 'Hospital' },
  trauma: { color: '#991B1B', icon: 'trauma', label: 'Trauma Centre' },
  police: { color: '#4285F4', icon: 'police', label: 'Police' },
  petrol: { color: '#EA4335', icon: 'fuel', label: 'Petrol Pump' },
  atm: { color: '#34A853', icon: 'atm', label: 'ATM' },
  mechanic: { color: '#FB8C00', icon: 'wrench', label: 'Mechanic' },
  towing: { color: '#E65100', icon: 'tow', label: 'Towing' },
  ev_charging: { color: '#34A853', icon: 'ev', label: 'EV Charging' },
  ev: { color: '#34A853', icon: 'ev', label: 'EV Charging' },
  pharmacy: { color: '#0D9488', icon: 'pharmacy', label: 'Pharmacy' },
  safe_zone: { color: '#64748B', icon: 'default', label: 'Safe Zone' },
  all: { color: '#64748B', icon: 'default', label: 'Place' },
}

export const REPORT_MARKER_STYLES = {
  road_block: { color: '#DC2626', icon: 'barrier', label: 'Road Block' },
  accident: { color: '#EF4444', icon: 'triangle', label: 'Accident' },
  traffic_jam: { color: '#FBBF24', icon: 'exclamation', label: 'Traffic' },
  waterlogging: { color: '#FBBF24', icon: 'exclamation', label: 'Waterlogging' },
  unsafe_area: { color: '#FBBF24', icon: 'alert', label: 'Unsafe Area' },
  broken_street_light: { color: '#FBBF24', icon: 'exclamation', label: 'Street Light' },
  police_checkpoint: { color: '#4285F4', icon: 'police', label: 'Checkpoint' },
  vehicle_breakdown: { color: '#FB8C00', icon: 'wrench', label: 'Breakdown' },
  default: { color: '#FBBF24', icon: 'exclamation', label: 'Community Alert' },
}

function pinHtml({ color, iconKey, selected = false }) {
  const icon = ICON_SVG[iconKey] || ICON_SVG.default
  const w = selected ? 42 : 36
  const h = selected ? 52 : 44
  return `
<div class="roadsos-map-pin${selected ? ' roadsos-map-pin--selected' : ''}" style="--pin-color:${color};width:${w}px;height:${h}px">
  <svg viewBox="0 0 40 52" width="${w}" height="${h}" class="roadsos-map-pin__svg" aria-hidden="true">
    <path d="${PIN_PATH}" fill="${color}"/>
    ${icon}
  </svg>
</div>`
}

export function buildPlacePinHtml(categoryId, selected = false) {
  const style = PLACE_MARKER_STYLES[categoryId] || PLACE_MARKER_STYLES.all
  return pinHtml({ color: style.color, iconKey: style.icon, selected })
}

export function buildReportPinHtml(reportType, selected = false) {
  const style = REPORT_MARKER_STYLES[reportType] || REPORT_MARKER_STYLES.default
  return pinHtml({ color: style.color, iconKey: style.icon, selected })
}

export function getPlaceMarkerStyle(categoryId) {
  return PLACE_MARKER_STYLES[categoryId] || PLACE_MARKER_STYLES.all
}

export function getReportMarkerStyle(reportType) {
  return REPORT_MARKER_STYLES[reportType] || REPORT_MARKER_STYLES.default
}

export function buildUserLocationHtml() {
  return `
<div class="roadsos-user-location" aria-hidden="true">
  <div class="roadsos-user-location__pulse"></div>
  <div class="roadsos-user-location__dot"></div>
</div>`
}

/** Navigation destination pin (distinct from place pins) */
export function buildDestinationPinHtml() {
  return `
<div class="roadsos-dest-pin" aria-hidden="true">
  <svg viewBox="0 0 40 52" width="40" height="52">
    <path d="${PIN_PATH}" fill="#7C3AED"/>
    <circle cx="20" cy="18" r="6" fill="#fff"/>
    <circle cx="20" cy="18" r="2.5" fill="#7C3AED"/>
  </svg>
</div>`
}

export function destinationPinIconSize() {
  return [40, 52]
}

export function destinationPinIconAnchor() {
  return [20, 48]
}

export function pinIconSize(selected = false) {
  return selected ? [42, 52] : [36, 44]
}

export function pinIconAnchor(selected = false) {
  const w = selected ? 42 : 36
  const h = selected ? 52 : 44
  return [w / 2, h - 4]
}

export function userLocationIconSize() {
  return [48, 48]
}

export function userLocationIconAnchor() {
  return [24, 24]
}
