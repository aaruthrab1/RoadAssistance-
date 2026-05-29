/** Inline error + retry — matches existing card/border styles */
export function FetchErrorInline({ message, onRetry, className = '' }) {
  return (
    <div className={`rounded-2xl border border-emergency/30 bg-emergency/10 p-4 text-center ${className}`}>
      <p className="text-sm text-emergency">{message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white"
        >
          Retry
        </button>
      ) : null}
    </div>
  )
}
