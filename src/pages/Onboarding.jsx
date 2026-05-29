import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { MapPin, Shield, Users, FileText, ChevronRight, ChevronLeft } from 'lucide-react'
import MobileShell from '../components/MobileShell'
import { useAuth } from '../context/AuthContext'
import { logProfileRedirect } from '../lib/authHelpers'
import { markOnboardingSeen } from '../lib/onboardingStorage'

const slides = [
  {
    icon: Users,
    color: 'from-primary to-blue-400',
    title: 'Trusted Contacts',
    description: 'Add trusted people who can be alerted during emergencies.',
  },
  {
    icon: MapPin,
    color: 'from-accent to-teal-400',
    title: 'Live Location Sharing',
    description:
      'Share your location with emergency services and trusted contacts when needed.',
  },
  {
    icon: Shield,
    color: 'from-emergency to-orange-500',
    title: 'SOS Assistance',
    description:
      'Quickly request help and view nearby hospitals, police stations and roadside assistance.',
  },
  {
    icon: FileText,
    color: 'from-warning to-amber-500',
    title: 'Documents & Medical ID',
    description:
      'Keep important documents and medical information ready during emergencies.',
  },
]

export default function Onboarding() {
  const [index, setIndex] = useState(0)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const reviewMode = searchParams.get('review') === '1'
  const { isAuthenticated, setupComplete, user, profile } = useAuth()

  const slide = slides[index]
  const Icon = slide.icon
  const isFirst = index === 0
  const isLast = index === slides.length - 1

  const finish = () => {
    if (!reviewMode) {
      markOnboardingSeen()
    }

    if (reviewMode) {
      navigate('/profile/app-settings', { replace: true })
      return
    }

    if (isAuthenticated) {
      const dest = setupComplete ? '/home' : '/setup'
      logProfileRedirect(user?.id, profile, `Onboarding→${dest}`)
      navigate(dest, { replace: true })
      return
    }

    navigate('/auth', { replace: true })
  }

  const goNext = () => {
    if (isLast) finish()
    else setIndex((i) => i + 1)
  }

  const goBack = () => {
    if (!isFirst) setIndex((i) => i - 1)
  }

  return (
    <MobileShell disableScroll className="flex flex-col">
      <div className="flex min-h-0 flex-1 flex-col px-6 pt-12">
        <div className="shrink-0 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
            {index + 1} of {slides.length}
          </span>
          <button
            type="button"
            onClick={finish}
            className="rounded-lg px-3 py-1.5 text-sm font-semibold text-primary"
          >
            Skip
          </button>
        </div>

        <div className="mt-4 shrink-0 flex justify-center gap-2">
          {slides.map((_, i) => (
            <div
              key={i}
              className={`h-1 rounded-full transition-all duration-300 ${
                i === index ? 'w-8 bg-primary' : 'w-4 bg-white/20'
              }`}
            />
          ))}
        </div>

        <div className="flex min-h-0 flex-1 flex-col items-center justify-center py-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={index}
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -40 }}
              transition={{ duration: 0.35 }}
              className="flex w-full max-w-[320px] flex-col items-center justify-center text-center"
            >
              <div
                className={`mb-8 flex h-32 w-32 items-center justify-center rounded-[2rem] bg-gradient-to-br ${slide.color} shadow-xl`}
              >
                <Icon className="h-16 w-16 text-white" strokeWidth={1.5} />
              </div>
              <h2 className="text-2xl font-bold leading-tight">{slide.title}</h2>
              <p className="mt-4 max-w-[300px] text-base leading-relaxed text-text-secondary">
                {slide.description}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="shrink-0 flex flex-col gap-3 pb-safe">
          <div className="flex gap-3">
            <button
              type="button"
              onClick={goBack}
              disabled={isFirst}
              className="flex flex-1 items-center justify-center gap-1 rounded-2xl border border-white/[0.08] bg-white/5 py-4 text-base font-semibold disabled:opacity-30"
            >
              <ChevronLeft className="h-5 w-5" />
              Back
            </button>
            <button
              type="button"
              onClick={goNext}
              className="flex flex-[1.4] items-center justify-center gap-1 rounded-2xl bg-primary py-4 text-base font-semibold text-white shadow-lg shadow-primary/25"
            >
              {isLast ? 'Get Started' : 'Next'}
              {!isLast && <ChevronRight className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>
    </MobileShell>
  )
}
