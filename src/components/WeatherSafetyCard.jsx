import { CloudFog, CloudRain, CloudSun, Loader2, Zap } from 'lucide-react'
import { FetchErrorInline } from './FetchErrorInline'
import { isSevereCategory } from '../lib/weatherMessages'

function WeatherIcon({ category, weatherCode }) {
  if (category === 'fog') return CloudFog
  if (category === 'thunderstorm') return Zap
  if (
    category === 'heavyRain' ||
    category === 'lightRain' ||
    (weatherCode != null && weatherCode >= 51)
  ) {
    return CloudRain
  }
  return CloudSun
}

export default function WeatherSafetyCard({
  weather,
  loading,
  error,
  usingFallback,
  onRetry,
  className = '',
  compact = false,
}) {
  if (loading && !weather && !error) {
    return (
      <div
        className={`flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-card p-4 ${className}`}
      >
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
        <p className="text-sm text-text-secondary">Checking weather…</p>
      </div>
    )
  }

  if (error && !weather) {
    return (
      <FetchErrorInline
        className={className}
        message={error || 'Weather unavailable'}
        onRetry={onRetry}
      />
    )
  }

  if (!weather) {
    return (
      <FetchErrorInline
        className={className}
        message={error || 'Weather unavailable'}
        onRetry={onRetry}
      />
    )
  }

  const category = weather.safetyCategory || 'clear'
  const Icon = WeatherIcon({ category, weatherCode: weather.weatherCode })
  const severe = isSevereCategory(category)
  const safetyMessage =
    weather.safetyMessage ||
    weather.rainWarning ||
    weather.visibilityNote ||
    'Check local conditions before you travel.'
  const drivingRecommendation =
    weather.drivingRecommendation || weather.drivingSuggestion || 'Drive according to conditions.'

  return (
    <div
      className={`rounded-2xl border border-accent/20 bg-gradient-to-br from-accent/10 to-card p-4 ${className}`}
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15">
          <Icon className="h-5 w-5 text-accent" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
            Weather Safety
          </p>
          <div className="mt-1 flex flex-wrap items-baseline gap-2">
            <p className="text-2xl font-bold">{weather.temperature}°C</p>
            <p className="text-sm text-text-secondary">{weather.condition}</p>
          </div>
          {usingFallback && weather.cityLabel && !compact && (
            <p className="mt-0.5 text-[10px] text-text-secondary">
              Using {weather.cityLabel} — enable GPS for local weather
            </p>
          )}
          <p
            className={`mt-2 text-sm leading-snug ${severe ? 'font-medium text-warning' : 'text-text-primary'}`}
          >
            {safetyMessage}
          </p>
          <p className="mt-2 text-sm leading-snug text-accent">{drivingRecommendation}</p>
        </div>
      </div>
    </div>
  )
}
