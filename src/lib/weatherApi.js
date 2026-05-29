import { withTimeout, FETCH_TIMEOUT_MS } from './fetchUtils'
import { DEFAULT_MAP_CENTER } from './places'
import { buildWeatherSafetyCopy } from './weatherMessages'

const OPEN_METEO = 'https://api.open-meteo.com/v1/forecast'

/** WMO weather codes → short label */
const WEATHER_LABELS = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Foggy',
  48: 'Depositing rime fog',
  51: 'Light drizzle',
  53: 'Drizzle',
  55: 'Heavy drizzle',
  56: 'Freezing drizzle',
  57: 'Heavy freezing drizzle',
  61: 'Light rain',
  63: 'Rain',
  65: 'Heavy rain',
  66: 'Freezing rain',
  67: 'Heavy freezing rain',
  71: 'Light snow',
  73: 'Snow',
  75: 'Heavy snow',
  77: 'Snow grains',
  80: 'Rain showers',
  81: 'Heavy rain showers',
  82: 'Violent rain showers',
  85: 'Snow showers',
  86: 'Heavy snow showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with hail',
  99: 'Thunderstorm with heavy hail',
}

function weatherLabel(code) {
  return WEATHER_LABELS[code] ?? 'Unknown'
}

export async function fetchWeather(lat, lng) {
  const url =
    `${OPEN_METEO}?latitude=${lat}&longitude=${lng}` +
    '&current=temperature_2m,weather_code,precipitation,relative_humidity_2m,visibility' +
    '&hourly=precipitation_probability&forecast_days=1&timezone=auto'

  const response = await withTimeout(fetch(url), FETCH_TIMEOUT_MS, 'Open-Meteo weather')

  if (!response.ok) {
    throw new Error(`Weather request failed (${response.status})`)
  }

  const data = await response.json()
  const current = data.current
  if (!current) throw new Error('Weather data unavailable')

  const code = current.weather_code ?? 0
  const temp = Math.round(current.temperature_2m ?? 0)
  const precipitation = current.precipitation ?? 0
  const visibilityM = current.visibility ?? null

  const precipProbs = data.hourly?.precipitation_probability ?? []
  const nextHours = precipProbs.slice(0, 6)
  const maxPrecipProb = nextHours.length ? Math.max(...nextHours) : 0

  const condition = weatherLabel(code)
  const { safetyCategory, safetyMessage, drivingRecommendation } = buildWeatherSafetyCopy({
    code,
    temp,
    precipitation,
    maxPrecipProb,
    visibilityM,
  })

  return {
    temperature: temp,
    condition,
    weatherCode: code,
    safetyCategory,
    safetyMessage,
    drivingRecommendation,
    humidity: current.relative_humidity_2m ?? null,
    usingFallback: false,
  }
}

export function getWeatherCoords(location) {
  if (location?.latitude != null && location?.longitude != null) {
    return { lat: location.latitude, lng: location.longitude, fromGps: true }
  }
  return {
    lat: DEFAULT_MAP_CENTER.latitude,
    lng: DEFAULT_MAP_CENTER.longitude,
    fromGps: false,
    cityLabel: DEFAULT_MAP_CENTER.label,
  }
}
