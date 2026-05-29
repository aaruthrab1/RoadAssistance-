import MobileShell from './MobileShell'
import BottomNav from './BottomNav'

export default function MainLayout({ children, showNav = true }) {
  return (
    <MobileShell disableScroll className="flex flex-col">
      <main
        className={`min-h-0 flex-1 overflow-y-auto overscroll-y-contain scrollbar-hide ${showNav ? 'pb-28' : ''}`}
      >
        {children}
      </main>
      {showNav && <BottomNav />}
    </MobileShell>
  )
}
