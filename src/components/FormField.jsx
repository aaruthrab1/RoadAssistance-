export function FormField({ label, children, className = '' }) {
  return (
    <div className={className}>
      {label && (
        <label className="mb-2 block text-sm font-medium text-text-secondary">{label}</label>
      )}
      {children}
    </div>
  )
}

export const inputClass =
  'w-full rounded-2xl border border-white/[0.08] bg-card px-4 py-3.5 text-sm outline-none focus:border-primary/50 transition'

export const selectClass = inputClass
