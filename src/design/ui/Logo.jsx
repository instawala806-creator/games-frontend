import { useId } from 'react'
import { Link } from 'react-router'
import { SITE } from '../../config/site'

// Original crown-and-crescent mark.
export function LogoMark({ className = 'h-9 w-9' }) {
  const id = useId()
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff3d1" />
          <stop offset="0.45" stopColor="#e4b246" />
          <stop offset="1" stopColor="#8a5e14" />
        </linearGradient>
        <radialGradient id={`${id}-bg`} cx="0.5" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#8a3dff" />
          <stop offset="1" stopColor="#3520a3" />
        </radialGradient>
      </defs>
      <circle cx="24" cy="24" r="22.5" fill={`url(#${id}-bg)`} stroke={`url(#${id}-g)`} strokeWidth="1.5" />
      <path
        d="M30.5 11.5a12.5 12.5 0 1 0 6 21.6 10.5 10.5 0 1 1-6-21.6Z"
        fill="none"
        stroke={`url(#${id}-g)`}
        strokeWidth="1.6"
        opacity="0.55"
      />
      <path
        d="M13 31.5 11 18.5l7 5.2L24 14l6 9.7 7-5.2-2 13Z"
        fill={`url(#${id}-g)`}
        stroke="#fff3d1"
        strokeWidth="0.6"
        strokeLinejoin="round"
      />
      <rect x="13" y="32.6" width="22" height="2.8" rx="1.2" fill={`url(#${id}-g)`} />
      <circle cx="24" cy="12.4" r="1.6" fill="#fff3d1" />
    </svg>
  )
}

export default function Logo({ onClick }) {
  return (
    <Link to="/" onClick={onClick} className="group flex items-center gap-2.5" aria-label={`${SITE.name} home`}>
      <LogoMark className="h-9 w-9 transition-transform duration-300 group-hover:rotate-[-6deg]" />
      <span className="font-display text-lg font-semibold tracking-[0.12em] text-gold leading-none">
        {SITE.name.toUpperCase()}
      </span>
    </Link>
  )
}
