import { useCallback, useEffect, useState } from 'react'
import { CircleCheck, Fingerprint, LoaderCircle, Mail, MonitorSmartphone, Phone, Plus, Trash2, TriangleAlert } from 'lucide-react'
import { useAuth } from '../auth/useAuth'
import { api } from '../../lib/api'
import Button from '../../design/ui/Button'
import TextField from '../../design/ui/TextField'
import VerifyPanel from '../auth/VerifyPanel'
import { addPasskey, passkeysUsable, wasCancelled } from '../../lib/passkeys'
import { visitorId } from '../../lib/fingerprint'
import { cn } from '../../design/ui/cn'

/**
 * Who the account belongs to, and what it is reached on.
 *
 * Accounts made before an address and a number were asked for still work;
 * this is where they fill the gaps. It is also where a passkey is added —
 * the fingerprint, face or screen lock that then signs in with one tap —
 * and where the browsers the account trusts can be looked over and dropped.
 */

const when = (d) => (d ? new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '—')

function Row({ icon: Icon, title, value, done, children }) {
  return (
    <div className="rounded-2xl border border-white/15 bg-white/5 p-4">
      <div className="flex items-start gap-3">
        <Icon size={19} className={cn('mt-0.5 shrink-0', done ? 'text-jade' : 'text-gold-300')} />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-gold-100">
            {title}
            {done ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-jade/15 px-2 py-0.5 text-[11px] font-bold text-jade">
                <CircleCheck size={12} /> Confirmed
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-gold-300/15 px-2 py-0.5 text-[11px] font-bold text-gold-200">
                <TriangleAlert size={12} /> Not confirmed
              </span>
            )}
          </p>
          <p className="mt-0.5 truncate text-sm text-haze">{value || 'Not set'}</p>
        </div>
      </div>
      {children && <div className="mt-3">{children}</div>}
    </div>
  )
}

export default function IdentityTab() {
  const { user, refreshUser } = useAuth()
  const [msg, setMsg] = useState(null)
  const [emailSent, setEmailSent] = useState(null)
  const [emailError, setEmailError] = useState(null)
  const [phone, setPhone] = useState('')
  const [phoneSent, setPhoneSent] = useState(null)
  const [phoneError, setPhoneError] = useState(null)
  const [busy, setBusy] = useState('')
  const [passkeys, setPasskeys] = useState(null)
  // Whether this device can complete a passkey at all, not merely whether
  // the browser knows the word. Asked once, asynchronously.
  const [canPasskey, setCanPasskey] = useState(false)

  useEffect(() => {
    let alive = true
    passkeysUsable().then((ok) => alive && setCanPasskey(ok))
    return () => {
      alive = false
    }
  }, [])
  const [devices, setDevices] = useState(null)

  // Reads only: the fetch returns the data and the callers decide what to
  // do with it, so the effect below never changes state on its way in.
  const fetchIdentity = useCallback(async () => {
    const id = await visitorId()
    const [keys, list] = await Promise.all([
      api('/auth/passkeys'),
      api(`/auth/devices${id ? `?visitorId=${encodeURIComponent(id)}` : ''}`),
    ])
    return { passkeys: keys.passkeys, devices: list.devices }
  }, [])

  const apply = useCallback((data) => {
    setPasskeys(data.passkeys)
    setDevices(data.devices)
  }, [])

  const reload = useCallback(async () => apply(await fetchIdentity()), [apply, fetchIdentity])

  useEffect(() => {
    let alive = true
    fetchIdentity()
      .then((data) => alive && apply(data))
      .catch((err) => alive && setMsg({ ok: false, text: err.message }))
    return () => {
      alive = false
    }
  }, [apply, fetchIdentity])

  const run = async (key, fn) => {
    setBusy(key)
    setMsg(null)
    try {
      return await fn()
    } catch (err) {
      setMsg({ ok: false, text: err.message })
      return null
    } finally {
      setBusy('')
    }
  }

  // ------------------------------------------------------------- the email

  const startEmail = () => run('email', async () => setEmailSent(await api('/auth/email/start', { method: 'POST' })))

  const confirmEmail = async (code) => {
    setEmailError(null)
    try {
      const { user: next } = await api('/auth/email/confirm', { method: 'POST', body: { code } })
      refreshUser(next)
      setEmailSent(null)
      setMsg({ ok: true, text: 'Email address confirmed.' })
      return true
    } catch (err) {
      setEmailError(err.message)
      return false
    }
  }

  // ------------------------------------------------------------- the number

  const startPhone = () =>
    run('phone', async () => {
      const sent = await api('/auth/phone/start', { method: 'POST', body: { phone } })
      setPhoneSent({ ...sent, phone })
    })

  const confirmPhone = async (code) => {
    setPhoneError(null)
    try {
      const { user: next } = await api('/auth/phone/confirm', { method: 'POST', body: { phone: phoneSent.phone, code } })
      refreshUser(next)
      setPhoneSent(null)
      setPhone('')
      setMsg({ ok: true, text: 'Mobile number confirmed.' })
      return true
    } catch (err) {
      setPhoneError(err.message)
      return false
    }
  }

  // ----------------------------------------------------------- the passkeys

  const onAddPasskey = () =>
    run('passkey', async () => {
      try {
        await addPasskey()
        await reload()
        setMsg({ ok: true, text: 'Passkey added. You can now sign in with your fingerprint.' })
      } catch (err) {
        if (!wasCancelled(err)) throw err
        // The device said no — cancelled, or nothing here that can hold a
        // passkey. Either way, saying so beats a button that does nothing.
        setMsg({
          ok: false,
          text: 'No passkey was added. Your device either cancelled, or has no fingerprint, face or screen lock set up yet.',
        })
      }
    })

  const onRemovePasskey = (id) =>
    run(`passkey:${id}`, async () => {
      await api(`/auth/passkeys/${id}`, { method: 'DELETE' })
      await reload()
    })

  const onForgetDevice = (id) =>
    run(`device:${id}`, async () => {
      await api(`/auth/devices/${id}`, { method: 'DELETE' })
      await reload()
    })

  return (
    <div className="flex flex-col gap-5">
      {msg && (
        <p
          role="status"
          className={cn(
            'rounded-xl border px-4 py-3 text-sm font-medium',
            msg.ok ? 'border-jade/50 bg-jade/10 text-jade' : 'border-ruby/60 bg-ruby/15 text-white',
          )}
        >
          {msg.text}
        </p>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-lg font-semibold text-gold-100">How we reach you</h2>

        <Row icon={Mail} title="Email" value={user.email} done={user.emailVerified}>
          {!user.emailVerified &&
            (emailSent ? (
              <VerifyPanel
                channel="email"
                sentTo={emailSent.sentTo}
                devCode={emailSent.devCode}
                resendIn={emailSent.resendIn}
                error={emailError}
                onSubmit={confirmEmail}
                onResend={async () => {
                  const sent = await api('/auth/email/start', { method: 'POST' })
                  setEmailSent(sent)
                  return sent
                }}
              />
            ) : (
              <Button type="button" variant="glass" size="sm" disabled={busy === 'email'} onClick={startEmail}>
                {busy === 'email' && <LoaderCircle size={15} className="animate-spin" />} Send me a code
              </Button>
            ))}
        </Row>

        <Row icon={Phone} title="Mobile number" value={user.phone ? `+${user.phone}` : ''} done={user.phoneVerified}>
          {phoneSent ? (
            <VerifyPanel
              channel="phone"
              sentTo={phoneSent.sentTo}
              devCode={phoneSent.devCode}
              resendIn={phoneSent.resendIn}
              error={phoneError}
              onSubmit={confirmPhone}
              onResend={async () => {
                const sent = await api('/auth/phone/start', { method: 'POST', body: { phone: phoneSent.phone } })
                setPhoneSent({ ...sent, phone: phoneSent.phone })
                return sent
              }}
            />
          ) : (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <TextField
                className="flex-1"
                name="phone"
                label={user.phone ? 'Change number' : 'Add a number'}
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={20}
                placeholder="10-digit mobile"
              />
              <Button
                type="button"
                variant="glass"
                size="md"
                className="sm:mb-0"
                disabled={phone.replace(/\D/g, '').length < 10 || busy === 'phone'}
                onClick={startPhone}
              >
                {busy === 'phone' && <LoaderCircle size={15} className="animate-spin" />} Send code
              </Button>
            </div>
          )}
        </Row>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-gold-100">Sign in with your fingerprint</h2>
          <p className="mt-1 text-sm text-haze">
            A passkey uses the fingerprint, face or screen lock already on this device. The key never leaves it, and we
            never see a fingerprint — your device simply vouches for you.
          </p>
        </div>

        {!canPasskey ? (
          <p className="rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-haze">
            This device has nothing to sign with. A passkey needs a fingerprint reader, a face scanner or a screen lock
            — set one up here, or add the passkey from your phone instead.
          </p>
        ) : (
          <>
            {passkeys === null ? (
              <LoaderCircle size={20} className="animate-spin text-haze" />
            ) : (
              passkeys.map((k) => (
                <div key={k.id} className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/5 px-4 py-3">
                  <Fingerprint size={19} className="shrink-0 text-jade" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{k.label}</p>
                    <p className="text-xs text-haze">Added {when(k.createdAt)} · last used {when(k.lastUsedAt)}</p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${k.label}`}
                    disabled={busy === `passkey:${k.id}`}
                    onClick={() => onRemovePasskey(k.id)}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-haze hover:bg-white/10 hover:text-ruby"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))
            )}
            <Button type="button" variant="glass" size="md" className="self-start" disabled={busy === 'passkey'} onClick={onAddPasskey}>
              {busy === 'passkey' ? <LoaderCircle size={16} className="animate-spin" /> : <Plus size={16} />} Add a passkey
            </Button>
          </>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-gold-100">Browsers you sign in from</h2>
          <p className="mt-1 text-sm text-haze">
            A browser we recognise signs in on your password alone. One we do not asks for a code as well. Drop any you
            no longer use.
          </p>
        </div>
        {devices === null ? (
          <LoaderCircle size={20} className="animate-spin text-haze" />
        ) : devices.length === 0 ? (
          <p className="rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-haze">No browsers are remembered yet.</p>
        ) : (
          devices.map((d) => (
            <div key={d.id} className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/5 px-4 py-3">
              <MonitorSmartphone size={19} className="shrink-0 text-gold-300" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">
                  {d.label}
                  {d.current && <span className="ml-2 rounded-full bg-jade/15 px-2 py-0.5 text-[11px] font-bold text-jade">This one</span>}
                </p>
                <p className="truncate text-xs text-haze">Last seen {when(d.lastSeenAt)}</p>
              </div>
              <button
                type="button"
                aria-label="Forget this browser"
                disabled={busy === `device:${d.id}`}
                onClick={() => onForgetDevice(d.id)}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-haze hover:bg-white/10 hover:text-ruby"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))
        )}
      </section>
    </div>
  )
}
