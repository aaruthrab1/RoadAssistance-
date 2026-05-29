import { useEffect, useState } from 'react'
import { SPLASH_DURATION_MS } from '../lib/loadingMessages'
import RoadSosSplashScreen from './RoadSosSplashScreen'

/** App-level splash on every open/refresh (8–10 seconds). */
export default function AppBootstrap({ children }) {
  const [splashDone, setSplashDone] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setSplashDone(true), SPLASH_DURATION_MS)
    return () => window.clearTimeout(timer)
  }, [])

  if (!splashDone) {
    return <RoadSosSplashScreen />
  }

  return children
}
