export const SPLASH_DURATION_MS = 9000
export const LOADING_MAX_MS = 3000

export const LOADING_MESSAGES = [
  'Preparing your safety dashboard…',
  'Getting emergency details ready…',
  'Securing your RoadSOS data…',
  'Loading your safety tools…',
]

export function pickLoadingMessage(index) {
  if (typeof index === 'number' && index >= 0) {
    return LOADING_MESSAGES[index % LOADING_MESSAGES.length]
  }
  return LOADING_MESSAGES[Math.floor(Math.random() * LOADING_MESSAGES.length)]
}
