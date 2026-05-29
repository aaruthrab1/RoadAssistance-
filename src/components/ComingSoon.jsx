import { Sparkles } from 'lucide-react'

export default function ComingSoon({ title, description }) {
  return (
    <div className="mx-5 rounded-2xl border border-white/[0.08] bg-card p-6 text-center">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
        <Sparkles className="h-6 w-6 text-primary" />
      </div>
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-text-secondary">{description}</p>
    </div>
  )
}
