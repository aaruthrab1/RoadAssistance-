const STORAGE_PREFIX = 'roadsos_weather_msg_'

const SAFETY_MESSAGES = {
  clear: [
    'Clear skies and good visibility. Safe driving conditions ahead.',
    'Weather conditions are favorable. Drive safely and enjoy your journey.',
    'Good visibility and calm weather expected today.',
    'Conditions look stable. A good day for routine travel.',
  ],
  cloudy: [
    'Cloud cover today with generally steady conditions.',
    'Overcast skies may reduce sunlight. Stay alert on shaded stretches.',
    'Grey skies ahead. Visibility should remain acceptable for driving.',
  ],
  lightRain: [
    'Light rain possible. Reduce speed and maintain safe distance.',
    'Roads may become slippery. Drive with extra caution.',
    'Wet road conditions expected. Stay alert while driving.',
    'Showers may pass through. Allow a little extra travel time.',
  ],
  heavyRain: [
    'Heavy rainfall expected. Avoid unnecessary travel if possible.',
    'Visibility may be reduced. Drive carefully and use headlights.',
    'Expect slower traffic and slippery roads.',
    'Downpours could affect braking distance. Plan for delays.',
  ],
  hot: [
    'High temperatures expected. Stay hydrated and check vehicle cooling systems.',
    'Warm conditions ahead. Carry water and avoid prolonged exposure to heat.',
    'Heat builds through the day. Take care if you are on a long drive.',
  ],
  fog: [
    'Reduced visibility reported. Drive slowly and use appropriate lights.',
    'Foggy conditions may affect visibility. Exercise extra caution.',
    'Mist or fog in the area. Give yourself more room to react.',
  ],
  thunderstorm: [
    'Storms in the forecast. Consider delaying non-essential trips.',
    'Thunderstorms may bring sudden wind and rain. Stay off exposed roads if you can.',
    'Unstable weather nearby. Pull over safely if conditions worsen.',
  ],
  snow: [
    'Snow or icy conditions possible. Check local road reports before you leave.',
    'Cold surfaces may stay slippery. Gentle inputs on steering and brakes help.',
    'Winter weather expected. Allow extra time and keep emergency supplies handy.',
  ],
  cold: [
    'Cold temperatures today. Tyres and battery performance can suffer in the chill.',
    'Frost is possible early or late in the day. Watch for slick patches.',
    'Bundle up and give your vehicle a moment to warm up before heavy demand.',
  ],
}

const DRIVING_RECOMMENDATIONS = {
  clear: [
    'Maintain normal following distance and scan the road ahead.',
    'Conditions look good for travel. Stay aware of changing traffic.',
    'Keep a steady pace and watch for pedestrians and cyclists.',
  ],
  cloudy: [
    'Use headlights if daylight feels dim, especially near dusk.',
    'Shaded roads can hide wet patches after earlier rain.',
    'Stay centered in your lane where visibility is limited by shade.',
  ],
  lightRain: [
    'Increase following distance and avoid sudden braking.',
    'Use wipers and headlights so other drivers can see you clearly.',
    'Steer smoothly through puddles and painted road markings.',
  ],
  heavyRain: [
    'Keep headlights on and allow extra time to reach your destination.',
    'Avoid standing water and reduce speed on curves and bridges.',
    'If visibility drops sharply, find a safe place to wait it out.',
  ],
  hot: [
    'Check tyre pressure before long trips and take breaks if needed.',
    'Keep drinking water in the vehicle for long drives.',
    'Park in shade when you stop and monitor engine temperature on climbs.',
  ],
  fog: [
    'Use low-beam headlights and avoid high beams in dense fog.',
    'Increase following distance and rely on road markings for guidance.',
    'Delay your trip if fog is thick and you do not need to travel now.',
  ],
  thunderstorm: [
    'Do not shelter under trees or overpasses during active lightning.',
    'Reduce speed and avoid cruise control on wet or gusty roads.',
    'Postpone travel until the storm passes if your route is optional.',
  ],
  snow: [
    'Fit appropriate tyres if snow is likely and clear all windows before moving.',
    'Brake earlier than usual and leave a wide gap to the vehicle ahead.',
    'Carry a scraper, blanket, and charged phone on winter routes.',
  ],
  cold: [
    'Check wipers and washer fluid before heading out.',
    'Allow extra braking distance on cold, damp mornings.',
    'Warm the cabin gradually and defrost windows fully before driving.',
  ],
}

const RAIN_CODES = new Set([
  51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99,
])

const HEAVY_RAIN_CODES = new Set([55, 57, 65, 67, 82, 81])

const SNOW_CODES = new Set([71, 73, 75, 77, 85, 86])

/** Pick a message that differs from the last one shown this session */
export function pickRotatingMessage(category, kind) {
  const pool =
    kind === 'driving' ? DRIVING_RECOMMENDATIONS[category] : SAFETY_MESSAGES[category]
  if (!pool?.length) return ''

  if (pool.length === 1) return pool[0]

  const key = `${STORAGE_PREFIX}${kind}_${category}`
  let lastIndex = -1
  try {
    const raw = sessionStorage.getItem(key)
    if (raw != null) lastIndex = Number.parseInt(raw, 10)
  } catch {
    /* sessionStorage unavailable */
  }

  let index = Math.floor(Math.random() * pool.length)
  if (index === lastIndex) {
    index = (index + 1) % pool.length
  }

  try {
    sessionStorage.setItem(key, String(index))
  } catch {
    /* ignore */
  }

  return pool[index]
}

export function classifyWeatherCategory({ code, temp, precipitation, maxPrecipProb, visibilityM }) {
  if (code === 95 || code === 96 || code === 99) return 'thunderstorm'
  if (code === 45 || code === 48) return 'fog'
  if (visibilityM != null && visibilityM < 2000) return 'fog'
  if (HEAVY_RAIN_CODES.has(code) || precipitation > 2 || maxPrecipProb >= 70) return 'heavyRain'
  if (RAIN_CODES.has(code) || precipitation > 0 || maxPrecipProb >= 30) return 'lightRain'
  if (SNOW_CODES.has(code)) return 'snow'
  if (temp >= 33) return 'hot'
  if (temp <= 5) return 'cold'
  if (code === 2 || code === 3) return 'cloudy'
  return 'clear'
}

export function isSevereCategory(category) {
  return ['heavyRain', 'fog', 'thunderstorm', 'snow'].includes(category)
}

export function buildWeatherSafetyCopy(weatherContext) {
  const category = classifyWeatherCategory(weatherContext)
  return {
    safetyCategory: category,
    safetyMessage: pickRotatingMessage(category, 'safety'),
    drivingRecommendation: pickRotatingMessage(category, 'driving'),
  }
}
