import { NavLink, useLocation } from 'react-router-dom'
import { Home, Map, Users, User, AlertTriangle } from 'lucide-react'
import { motion } from 'framer-motion'

const tabs = [
  { to: '/home', icon: Home, label: 'Home' },
  { to: '/map', icon: Map, label: 'Map' },
  { to: '/sos', icon: AlertTriangle, label: 'SOS', center: true },
  { to: '/community', icon: Users, label: 'Community' },
  { to: '/profile', icon: User, label: 'Profile' },
]

export default function BottomNav() {
  const location = useLocation()

  return (
    <nav className="fixed bottom-0 left-1/2 z-50 w-full max-w-[430px] -translate-x-1/2 border-t border-white/[0.08] bg-card/95 pb-safe backdrop-blur-xl">
      <div className="relative flex items-end justify-around px-2 pt-2 pb-3">
        {tabs.map(({ to, icon: Icon, label, center }) => {
          const active = location.pathname === to

          if (center) {
            return (
              <NavLink key={to} to={to} className="relative -mt-8 flex flex-col items-center">
                <motion.div
                  whileTap={{ scale: 0.92 }}
                  className={`flex h-[60px] w-[60px] items-center justify-center rounded-full shadow-lg shadow-emergency/40 ${
                    active
                      ? 'bg-emergency ring-4 ring-emergency/30'
                      : 'bg-emergency'
                  }`}
                >
                  <Icon className="h-7 w-7 text-white" strokeWidth={2.5} />
                </motion.div>
                <span
                  className={`mt-1 text-[10px] font-semibold ${
                    active ? 'text-emergency' : 'text-text-secondary'
                  }`}
                >
                  {label}
                </span>
              </NavLink>
            )
          }

          return (
            <NavLink
              key={to}
              to={to}
              className="flex min-w-[56px] flex-col items-center gap-1 py-1"
            >
              <Icon
                className={`h-6 w-6 ${active ? 'text-primary' : 'text-text-secondary'}`}
                strokeWidth={active ? 2.5 : 2}
              />
              <span
                className={`text-[10px] font-medium ${
                  active ? 'text-primary' : 'text-text-secondary'
                }`}
              >
                {label}
              </span>
            </NavLink>
          )
        })}
      </div>
    </nav>
  )
}
