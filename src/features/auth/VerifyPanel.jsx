import { useEffect, useState } from 'react'
import { CircleCheck, LoaderCircle, Mail, Smartphone } from 'lucide-react'
import Button from '../../design/ui/Button'
import { cn } from '../../design/ui/cn'

/**
 * "We sent you a code." One of these per channel.
 *
 * The code is six digits and nothing else, so the field accepts nothing else
 * and submits itself the moment the sixth lands — on a phone that is the
 * difference between a sign-up finished and a sign-up abandoned. Resending
 * is behind the same cooldown the server keeps, shown as a countdown rather
 * than as a button that fails.
 */
export default function VerifyPanel({ channel, sentTo, devCode, resendIn = 60, done, busy, error, onSubmit, onResend }) {
  const [code, setCode] = useState('')
  const [left, setLeft] = useState(resendIn)
  const [resending, setResending] = useState(false)
  const Icon = channel === 'email' ? Mail : Smartphone

  useEffect(() => {
    if (done || left <= 0) return undefined
    const t = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000)
    return () => clearInterval(t)
  }, [left, done])

  // The parent answers false when the code was wrong, which is the one
  // moment the field should empty itself — ready for the next try.
  const submit = async (value) => {
    if ((await onSubmit(value)) === false) setCode('')
  }

  const change = (e) => {
    const next = e.target.value.replace(/\D/g, '').slice(0, 6)
    setCode(next)
    // Six digits is the whole code: waiting for a button press here is a
    // tap nobody needs, and on a phone it is the tap people do not make.
    if (next.length === 6 && !busy) submit(next)
  }

  const resend = async () => {
    setResending(true)
    try {
      const res = await onResend()
      setLeft(res?.resendIn ?? 60)
    } finally {
      setResending(false)
    }
  }

  if (done) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-jade/45 bg-jade/10 px-4 py-3">
        <CircleCheck size={20} className="shrink-0 text-jade" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white">{channel === 'email' ? 'Email confirmed' : 'Number confirmed'}</p>
          <p className="truncate text-xs text-haze">{sentTo}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-white/15 bg-white/5 p-4">
      <div className="flex items-center gap-3">
        <Icon size={20} className="shrink-0 text-gold-300" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-gold-100">
            {channel === 'email' ? 'Code sent to your email' : 'Code sent by SMS'}
          </p>
          <p className="truncate text-xs text-haze">{sentTo}</p>
        </div>
      </div>

      <input
        value={code}
        onChange={change}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={6}
        aria-label={`6-digit code sent ${channel === 'email' ? 'to your email' : 'by SMS'}`}
        aria-invalid={error ? true : undefined}
        placeholder="______"
        className={cn(
          'mt-3 h-14 w-full rounded-xl border bg-white/10 text-center font-mono text-2xl tracking-[0.5em] text-white',
          'placeholder:text-haze/40 focus:border-gold-300 focus:bg-white/15 focus:outline-none',
          error ? 'border-ruby' : 'border-white/20',
        )}
      />

      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-pink-200">
          {error}
        </p>
      )}

      {devCode && (
        <p className="mt-2 rounded-lg border border-gold-300/40 bg-gold-300/10 px-3 py-1.5 text-xs text-gold-100">
          Nothing is configured to send this yet, so here it is: <strong className="font-mono">{devCode}</strong>
        </p>
      )}

      <div className="mt-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={resend}
          disabled={left > 0 || resending}
          className="text-xs font-semibold text-gold-200 transition-colors hover:text-gold-100 disabled:cursor-not-allowed disabled:text-haze"
        >
          {resending ? 'Sending…' : left > 0 ? `Send again in ${left}s` : 'Send another code'}
        </button>
        <Button type="button" size="sm" variant="glass" disabled={code.length !== 6 || busy} onClick={() => submit(code)}>
          {busy && <LoaderCircle size={15} className="animate-spin" />} Confirm
        </Button>
      </div>
    </div>
  )
}
