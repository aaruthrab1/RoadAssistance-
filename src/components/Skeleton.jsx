export function Skeleton({ className = '' }) {
  return (
    <div
      className={`animate-pulse rounded-2xl bg-white/10 ${className}`}
      aria-hidden
    />
  )
}

export function PlaceCardSkeleton() {
  return (
    <div className="flex gap-3 rounded-2xl border border-white/[0.08] bg-card p-4">
      <Skeleton className="h-11 w-11 shrink-0 rounded-xl" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
      </div>
    </div>
  )
}
