import { Shield } from 'lucide-react'
import MobileShell from './MobileShell'
import LoadingDots from './LoadingDots'
import { pickLoadingMessage } from '../lib/loadingMessages'

function LoadingContent({ message }) {
  const text = message || pickLoadingMessage()

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-8 text-center">
      <div className="relative mb-6">
        <div className="absolute inset-0 rounded-2xl bg-primary/15 blur-xl" />
        <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-accent">
          <Shield className="h-8 w-8 text-white" strokeWidth={1.5} />
        </div>
      </div>

      <h2 className="text-xl font-extrabold tracking-tight">
        Road<span className="text-primary">SOS</span>
      </h2>

      <LoadingDots className="mt-8" />

      <p className="mt-5 max-w-[260px] text-sm leading-relaxed text-text-secondary">{text}</p>
    </div>
  )
}

/**
 * Full-screen RoadSOS loading state (max 3s enforced by caller).
 * @param {boolean} [embedded] — render without MobileShell (inside a page shell)
 */
export default function RoadSosLoadingScreen({ message, embedded = false }) {
  if (embedded) {
    return (
      <div className="flex h-full min-h-[50dvh] w-full items-center justify-center bg-app-bg">
        <LoadingContent message={message} />
      </div>
    )
  }

  return (
    <MobileShell disableScroll className="flex flex-col">
      <LoadingContent message={message} />
    </MobileShell>
  )
}

export { LoadingContent }
