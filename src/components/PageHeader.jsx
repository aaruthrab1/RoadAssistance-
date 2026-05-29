import { useNavigate } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'

export default function PageHeader({ title, subtitle, back = false, right }) {
  const navigate = useNavigate()

  return (
    <header className="flex items-center justify-between px-5 pt-12 pb-4">
      <div className="flex items-center gap-3">
        {back && (
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/5"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}
        <div>
          {subtitle && (
            <p className="text-xs font-medium text-text-secondary">{subtitle}</p>
          )}
          <h1 className="text-xl font-bold tracking-tight">{title}</h1>
        </div>
      </div>
      {right && <div>{right}</div>}
    </header>
  )
}
