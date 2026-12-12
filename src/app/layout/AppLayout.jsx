import { Suspense, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import Header from './Header'
import Footer from './Footer'
import BottomNav from './BottomNav'
import AmbientBackground from '../../design/background/AmbientBackground'
import PageLoader from './PageLoader'
import { cn } from '../../design/ui/cn'

function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (!hash) window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, hash])
  return null
}

export default function AppLayout() {
  const { pathname } = useLocation()
  // Game screens go full-screen on phones: their own top bar and control dock
  // replace the site header, footer and tab bar.
  const inGame = pathname.startsWith('/play/')
  return (
    <div className="relative flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-gold-300 px-4 py-2 text-ink-950 focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <AmbientBackground />
      <ScrollToTop />
      <Header className={cn(inGame && 'max-md:hidden')} />
      <main id="main" className={cn('flex-1', !inGame && 'pb-[calc(5.75rem+env(safe-area-inset-bottom))] md:pb-0')}>
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer className={cn(inGame ? 'max-md:hidden' : 'max-md:mb-[calc(5.75rem+env(safe-area-inset-bottom))]')} />
      {!inGame && <BottomNav />}
    </div>
  )
}
