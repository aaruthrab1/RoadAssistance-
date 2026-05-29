import { motion } from 'framer-motion'

export default function LoadingDots({ className = '' }) {
  return (
    <div className={`flex justify-center gap-1.5 ${className}`} aria-label="Loading">
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          className="h-1.5 w-1.5 rounded-full bg-primary"
          animate={{ opacity: [0.3, 1, 0.3] }}
          transition={{ duration: 1, repeat: Infinity, delay: i * 0.2 }}
        />
      ))}
    </div>
  )
}
