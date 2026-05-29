import { motion } from 'framer-motion'
import { Shield } from 'lucide-react'
import MobileShell from './MobileShell'
import LoadingDots from './LoadingDots'

function SplashContent() {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-8">
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="relative mb-8"
      >
        <div className="absolute inset-0 rounded-3xl bg-primary/20 blur-2xl" />
        <div className="relative flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-primary to-accent">
          <Shield className="h-12 w-12 text-white" strokeWidth={1.5} />
        </div>
      </motion.div>

      <div className="flex flex-col items-center text-center">
        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="text-3xl font-extrabold tracking-tight"
        >
          Road<span className="text-primary">SOS</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="mt-2 text-sm font-medium text-emergency"
        >
          Lose the fear, help is near.
        </motion.p>
      </div>

      <LoadingDots className="mt-12" />
    </div>
  )
}

/** Opening splash — RoadSOS brand, tagline, loading dots */
export default function RoadSosSplashScreen() {
  return (
    <MobileShell disableScroll className="flex flex-col">
      <SplashContent />
    </MobileShell>
  )
}

export { SplashContent }
