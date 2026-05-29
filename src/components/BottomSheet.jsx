import { motion } from 'framer-motion'

export default function BottomSheet({ title, subtitle, expanded, onToggle, children, className = '' }) {
  return (
    <motion.div
      layout
      className={`rounded-t-3xl border-t border-white/[0.08] bg-card/98 backdrop-blur-xl ${className}`}
    >
      <button type="button" onClick={onToggle} className="flex w-full flex-col items-center py-3">
        <div className="h-1 w-10 rounded-full bg-white/20" />
        {title && <p className="mt-2 text-sm font-semibold">{title}</p>}
        {subtitle && <p className="text-xs text-text-secondary">{subtitle}</p>}
      </button>
      <div
        className={`overflow-y-auto px-4 pb-6 scrollbar-hide transition-all duration-300 ${
          expanded ? 'max-h-[55vh]' : 'max-h-[38vh]'
        }`}
      >
        {children}
      </div>
    </motion.div>
  )
}
