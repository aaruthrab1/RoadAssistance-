/**
 * Mobile viewport shell (max 430px).
 * By default the content area scrolls. Pass disableScroll for pages that
 * manage their own scroll (Setup, MainLayout + bottom nav).
 */
export default function MobileShell({ children, className = '', disableScroll = false }) {
  return (
    <div className="flex h-[100dvh] items-stretch justify-center overflow-hidden bg-shell-bg">
      <div
        className={`relative flex h-full w-full max-w-[430px] flex-col overflow-hidden bg-app-bg shadow-2xl ${className}`}
      >
        {disableScroll ? (
          children
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain scrollbar-hide">
            {children}
          </div>
        )}
      </div>
    </div>
  )
}
