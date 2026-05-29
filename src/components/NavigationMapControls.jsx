import { Crosshair, Maximize2, X } from 'lucide-react'

export default function NavigationMapControls({
  visible,
  onCenterMe,
  onZoomRoute,
  onEndNavigation,
  showEnd = false,
  /** Pin to bottom of map (above route panel / safe area) */
  dockBottom = false,
  aboveBottomNav = false,
}) {
  if (!visible) return null

  let positionClass = 'top-32'
  if (dockBottom) {
    positionClass = aboveBottomNav
      ? 'bottom-[calc(10.5rem+env(safe-area-inset-bottom,0px))] top-auto'
      : 'bottom-4 top-auto'
  }

  return (
    <div
      className={`pointer-events-none absolute inset-x-0 z-[1100] flex justify-center px-4 ${positionClass}`}
    >
      <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-white/[0.12] bg-card/95 px-1 py-1 shadow-lg backdrop-blur-md">
        <button
          type="button"
          onClick={onCenterMe}
          className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 active:bg-white/10"
          aria-label="Center on me"
        >
          <Crosshair className="h-4 w-4 text-primary" />
        </button>
        <button
          type="button"
          onClick={onZoomRoute}
          className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 active:bg-white/10"
          aria-label="Zoom to route"
        >
          <Maximize2 className="h-4 w-4 text-text-primary" />
        </button>
        {showEnd && (
          <button
            type="button"
            onClick={onEndNavigation}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-emergency/90 active:bg-emergency"
            aria-label="End navigation"
          >
            <X className="h-4 w-4 text-white" />
          </button>
        )}
      </div>
    </div>
  )
}
