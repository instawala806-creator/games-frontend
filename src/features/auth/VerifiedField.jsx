import { useEffect, useId, useRef, useState } from 'react'
import { CircleCheck, LoaderCircle } from 'lucide-react'
import { api } from '../../lib/api'
import { cn } from '../../design/ui/cn'

/**
 * A field that proves itself where it stands.
 *
 * Type an address or a number, press Verify, and a code comes to it. The box
 * for that code opens directly underneath — no second page, nothing lost on
 * the way. Once it answers, the field locks with a tick and the form holds a
 * signed note for that exact value.
 *
 * Changing the value afterwards drops the note, because a note for one
 * address says nothing about another. The server checks that too; this only
 * saves somebody from finding out at the very end.
 */

const DIGITS = 6

export default function VerifiedField({
  channel,
  label,
  hint,
  icon: Icon,
  value,
  onChange,
  proof,
  onProof,
  error,
  disabled,
  ...input
}) {
  const id = useId()
  const [stage, setStage] = useState('idle') // idle | sending | code | done
  const [code, setCode] = useState('')
  const [notice, setNotice] = useState(null)
  const [busy, setBusy] = useState(false)
  const [waitFor, setWaitFor] = useState(0)
  const codeBox = useRef(null)

  const verified = !!proof
  const ready = value.trim().length >= (channel === 'email' ? 5 : 10)

  // The resend countdown. One interval, cleared when it runs out.
  useEffect(() => {
    if (waitFor <= 0) return undefined
    const t = setInterval(() => setWaitFor((s) => (s <= 1 ? 0 : s - 1)), 1000)
    return () => clearInterval(t)
  }, [waitFor])

  // Editing the field makes the note stale, so it is dropped the moment the
  // value moves. Confirming again is one press of the button.
  const edit = (e) => {
    // A new value is a new target, and the wait that belonged to the old one
    // does not carry over to it.
    if (e.target.value.trim() !== value.trim()) {
      setStage('idle')
      setNotice(null)
      setWaitFor(0)
      setCode('')
      if (verified) onProof(null)
    }
    onChange(e)
  }

  const send = async () => {
    setBusy(true)
    setNotice(null)
    try {
      const res = await api('/auth/signup/code', { method: 'POST', body: { channel, value } })
      setStage('code')
      setCode('')
      setWaitFor(res.resendIn ?? 60)
      setNotice({ ok: true, text: res.devCode ? `Code: ${res.devCode} (shown because nothing was sent)` : `Code sent to ${res.sentTo}.` })
      requestAnimationFrame(() => codeBox.current?.focus())
    } catch (err) {
      setNotice({ ok: false, text: err.fields?.[channel] ?? err.message })
      if (err.code === 'CODE_COOLDOWN') {
        setStage('code')
        setWaitFor(err.details?.retryAfter ?? 60)
      }
    } finally {
      setBusy(false)
    }
  }

  const confirm = async (typed) => {
    setBusy(true)
    setNotice(null)
    try {
      const res = await api('/auth/signup/confirm', { method: 'POST', body: { channel, value, code: typed } })
      onProof(res.proof)
      setStage('done')
      setNotice(null)
    } catch (err) {
      setNotice({ ok: false, text: err.message })
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  const onCode = (e) => {
    const next = e.target.value.replace(/\D/g, '').slice(0, DIGITS)
    setCode(next)
    if (next.length === DIGITS) confirm(next)
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-gold-100">
        {label}
      </label>

      <div className="flex gap-2">
        <div className="relative flex-1">
          {Icon && <Icon size={18} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-haze" />}
          <input
            id={id}
            value={value}
            onChange={edit}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-describedby={`${id}-note`}
            className={cn(
              'h-12 w-full rounded-xl border bg-white/10 px-4 text-base text-white placeholder:text-haze/70 transition-colors',
              'focus:border-gold-300 focus:bg-white/15 focus:outline-none',
              'disabled:cursor-default disabled:opacity-100',
              Icon && 'pl-11',
              verified ? 'border-jade/70 pr-10' : error ? 'border-ruby' : 'border-white/20',
            )}
            {...input}
          />
          {verified && <CircleCheck size={19} aria-hidden="true" className="absolute right-3 top-1/2 -translate-y-1/2 text-jade" />}
        </div>

        {verified ? (
          <span className="grid h-12 shrink-0 place-items-center rounded-xl bg-jade/15 px-4 text-sm font-bold text-jade">Verified</span>
        ) : (
          <button
            type="button"
            onClick={send}
            disabled={!ready || busy || disabled || waitFor > 0}
            className={cn(
              'h-12 shrink-0 rounded-xl px-4 text-sm font-bold transition-colors',
              'bg-gold-300 text-ink-950 hover:bg-gold-200',
              'disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-haze',
            )}
          >
            {busy && stage !== 'code' ? (
              <LoaderCircle size={16} className="mx-auto animate-spin" />
            ) : waitFor > 0 ? (
              `${waitFor}s`
            ) : stage === 'code' ? (
              'Resend'
            ) : (
              'Verify'
            )}
          </button>
        )}
      </div>

      {/* The code goes in right here, under the field it belongs to. */}
      {stage === 'code' && !verified && (
        <div className="mt-1 flex items-center gap-2 rounded-xl border border-gold-300/40 bg-gold-300/10 p-2">
          <input
            ref={codeBox}
            value={code}
            onChange={onCode}
            disabled={busy}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={DIGITS}
            placeholder="6-digit code"
            aria-label={`Code sent to your ${channel === 'email' ? 'email' : 'mobile'}`}
            className="h-10 w-full rounded-lg border border-white/20 bg-ink-950/40 px-3 text-center text-lg font-bold tracking-[0.35em] text-white placeholder:tracking-normal placeholder:text-sm placeholder:font-normal placeholder:text-haze/70 focus:border-gold-300 focus:outline-none"
          />
          {busy && <LoaderCircle size={18} className="shrink-0 animate-spin text-gold-200" />}
        </div>
      )}

      <p
        id={`${id}-note`}
        role={notice && !notice.ok ? 'alert' : undefined}
        className={cn(
          'text-xs',
          error || (notice && !notice.ok) ? 'text-sm font-medium text-pink-200' : notice?.ok ? 'text-jade' : 'text-haze',
        )}
      >
        {error || notice?.text || (verified ? 'Confirmed.' : hint)}
      </p>
    </div>
  )
}
