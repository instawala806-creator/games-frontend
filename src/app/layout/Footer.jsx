import { Link } from 'react-router'
import { LogoMark } from '../../design/ui/Logo'
import { SITE } from '../../config/site'
import { cn } from '../../design/ui/cn'

export default function Footer({ className }) {
  return (
    <footer className={cn('mt-16 border-t border-white/5 bg-ink-950/60 md:mt-24', className)}>
      <div className="mx-auto grid max-w-7xl gap-8 px-5 py-12 sm:px-8 md:grid-cols-[1.4fr_1fr]">
        <div className="flex gap-4">
          <LogoMark className="h-10 w-10 shrink-0" />
          <div>
            <p className="font-display text-base tracking-[0.12em] text-gold-200">{SITE.name.toUpperCase()}</p>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-haze">{SITE.disclaimer}</p>
          </div>
        </div>
        <nav aria-label="Footer" className="flex gap-6 text-sm md:justify-end">
          <Link to="/" className="text-haze hover:text-gold-200">
            Home
          </Link>
          <Link to="/lobby" className="text-haze hover:text-gold-200">
            Lobby
          </Link>
        </nav>
      </div>
      <div className="border-t border-white/5 py-5 text-center text-xs text-haze/70">
        © {new Date().getFullYear()} {SITE.name}. For entertainment only. 18+.
      </div>
    </footer>
  )
}
