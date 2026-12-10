import { useId, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { cn } from './cn'

export default function TextField({ label, error, hint, className, type = 'text', icon: Icon, children, ...input }) {
  const id = useId()
  const [reveal, setReveal] = useState(false)
  const isPassword = type === 'password'
  const describedBy = [error ? `${id}-err` : hint ? `${id}-hint` : null, children ? `${id}-extra` : null].filter(Boolean).join(' ') || undefined
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-semibold text-gold-100">
        {label}
      </label>
      <div className="relative">
        {Icon && <Icon size={18} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-haze" />}
        <input
          id={id}
          type={isPassword && reveal ? 'text' : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'h-12 w-full rounded-xl border bg-white/10 px-4 text-base text-white placeholder:text-haze/70 transition-colors',
            'focus:border-gold-300 focus:bg-white/15 focus:outline-none',
            Icon && 'pl-11',
            isPassword && 'pr-12',
            error ? 'border-neon-pink' : 'border-white/20',
          )}
          {...input}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setReveal((r) => !r)}
            className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-haze hover:bg-white/10 hover:text-white"
            aria-label={reveal ? 'Hide password' : 'Show password'}
            aria-pressed={reveal}
          >
            {reveal ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>
      {children && <div id={`${id}-extra`}>{children}</div>}
      {error ? (
        <p id={`${id}-err`} className="text-sm font-medium text-pink-200">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-xs text-haze">
            {hint}
          </p>
        )
      )}
    </div>
  )
}
