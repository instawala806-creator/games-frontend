import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { motion } from 'motion/react'
import { ArrowLeft, AtSign, Fingerprint, Gift, LoaderCircle, Lock, Phone, ShieldCheck, User } from 'lucide-react'
import { useAuth } from './useAuth'
import Button from '../../design/ui/Button'
import GlassCard from '../../design/ui/GlassCard'
import TextField from '../../design/ui/TextField'
import { LogoMark } from '../../design/ui/Logo'
import PasswordMeter from './PasswordMeter'
import VerifyPanel from './VerifyPanel'
import VerifiedField from './VerifiedField'
import { passwordChecks } from './passwordStrength'
import { passkeysUsable, wasCancelled } from '../../lib/passkeys'
import { SITE } from '../../config/site'
import { cn } from '../../design/ui/cn'

/**
 * One page, three ways in.
 *
 * Signing up, the address and the number each prove themselves beside their
 * own field: press Verify, a code arrives, type it in the box that opens
 * underneath, and the field locks with a tick. The form goes in once, at the
 * end. Signing in is a password — and, from a browser the account has never
 * used, a code as well. Or neither: a passkey is the device's own
 * fingerprint or face, and it is one tap.
 */

const EMPTY = {
  login: { identifier: '', password: '' },
  register: { username: '', email: '', phone: '', password: '', acceptTerms: false },
}

export default function AuthPage({ mode }) {
  const isLogin = mode === 'login'
  const { status, notice, login, confirmLogin, signup, loginWithPasskey } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from ?? '/lobby'

  const [values, setValues] = useState(EMPTY[mode])
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [passkeyBusy, setPasskeyBusy] = useState(false)
  // Asked once, because the answer needs a round trip to the platform.
  const [canPasskey, setCanPasskey] = useState(false)

  useEffect(() => {
    let alive = true
    passkeysUsable().then((ok) => alive && setCanPasskey(ok))
    return () => {
      alive = false
    }
  }, [])
  // The single code a sign-in from a new browser asks for. Sign-up has no
  // step of its own any more: its fields confirm themselves in place.
  const [pending, setPending] = useState(null)
  const [codeError, setCodeError] = useState({})
  // The signed notes the two confirmed fields handed back.
  const [proofs, setProofs] = useState({ email: null, phone: null })

  if (status === 'authenticated' && !submitting && !passkeyBusy) return <Navigate to={from} replace />

  const onChange = (e) => {
    const { name, value, type, checked } = e.target
    setValues((v) => ({ ...v, [name]: type === 'checkbox' ? checked : value }))
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }))
    if (formError) setFormError('')
  }

  const validate = () => {
    const e = {}
    if (isLogin) {
      if (!values.identifier.trim()) e.identifier = 'Enter your email, phone or username.'
      if (!values.password) e.password = 'Enter your password.'
      return e
    }
    if (!/^[A-Za-z0-9_]{3,20}$/.test(values.username.trim())) e.username = '3–20 letters, numbers or underscores.'
    if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) e.email = 'Enter a valid email address.'
    if (values.phone.replace(/\D/g, '').length < 10) e.phone = 'Enter your 10-digit mobile number.'
    if (!proofs.email) e.email = e.email ?? 'Press Verify and enter the code we send.'
    if (!proofs.phone) e.phone = e.phone ?? 'Press Verify and enter the code we send.'
    const failed = passwordChecks(values.password, values).find((c) => !c.ok)
    if (failed) e.password = `Password needs: ${failed.label.toLowerCase()}.`
    if (!values.acceptTerms) e.acceptTerms = 'Please confirm you are 18+ and accept the terms.'
    return e
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    const local = validate()
    if (Object.keys(local).length) return setErrors(local)

    setSubmitting(true)
    setErrors({})
    setFormError('')
    try {
      if (isLogin) {
        const res = await login(values)
        if (res.step === 'verify') setPending({ kind: 'login', ...res })
        else navigate(from, { replace: true })
      } else {
        await signup({ ...values, emailProof: proofs.email, phoneProof: proofs.phone })
        navigate(from, { replace: true })
      }
    } catch (err) {
      if (err.code === 'EMAIL_TAKEN') setErrors({ email: err.message })
      else if (err.code === 'PHONE_TAKEN') setErrors({ phone: err.message })
      else if (err.code === 'USERNAME_TAKEN') setErrors({ username: err.message })
      else if (err.fields) setErrors(err.fields)
      else setFormError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const onPasskey = async () => {
    setPasskeyBusy(true)
    setFormError('')
    try {
      // Through the provider, so the session the server just started is the
      // one the rest of the app sees. Signing in on the server alone would
      // leave this page a guest, and the redirect would land back here.
      await loginWithPasskey()
      navigate(from, { replace: true })
    } catch (err) {
      // WebAuthn deliberately gives the same answer whether the person
      // changed their mind or the device simply had no passkey for us, so
      // say something that covers both rather than nothing at all.
      setFormError(
        wasCancelled(err)
          ? 'No passkey was used. If you have not added one on this device yet, sign in with your password and add it from your account page.'
          : err.message || 'That passkey could not be used. Sign in with your password instead.',
      )
    } finally {
      setPasskeyBusy(false)
    }
  }

  // --------------------------------------------------------- the code steps

  const say = (channel, message) => {
    setCodeError((c) => ({ ...c, [channel]: message }))
    return false
  }

  const submitLoginCode = async (code) => {
    setCodeError({})
    try {
      await confirmLogin({ challengeToken: pending.challengeToken, code })
      navigate(from, { replace: true })
      return true
    } catch (err) {
      return say(pending.channel === 'email' ? 'email' : 'phone', err.message)
    }
  }

  const startOver = () => {
    setPending(null)
    setCodeError({})
    setProofs({ email: null, phone: null })
    setValues(EMPTY[mode])
  }

  // ----------------------------------------------------------------- render

  const heading = pending ? 'One more step' : isLogin ? 'Welcome back' : 'Create your account'

  const blurb = pending
    ? 'This is a device we have not seen before, so we sent a code to check it is you.'
    : isLogin
      ? 'Sign in with your email, phone number or username.'
      : 'Free to join. Confirm your email and mobile, and the coins are yours.'

  return (
    <section className="mx-auto flex min-h-[calc(100dvh-10rem)] max-w-md flex-col justify-center px-4 py-8 sm:px-5 sm:py-12">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
        <GlassCard className="p-6 sm:p-9">
          <div className="flex flex-col items-center text-center">
            <LogoMark className="h-14 w-14" />
            <h1 className="mt-4 font-display text-2xl font-semibold text-gold-100 sm:text-3xl">{heading}</h1>
            <p className="mt-2 text-sm text-haze">{blurb}</p>
          </div>

          {!pending && (
            <div className="mt-6 grid grid-cols-2 rounded-2xl border border-white/15 bg-white/5 p-1" role="tablist" aria-label="Account">
              {[
                ['login', '/login', 'Sign in'],
                ['register', '/register', 'Create account'],
              ].map(([m, to, label]) => (
                <Link
                  key={m}
                  to={to}
                  replace
                  state={location.state}
                  role="tab"
                  aria-selected={mode === m}
                  className={cn(
                    'rounded-xl py-2.5 text-center text-sm font-semibold transition-colors',
                    mode === m ? 'bg-gold-300 text-ink-950' : 'text-white/80 hover:text-white',
                  )}
                >
                  {label}
                </Link>
              ))}
            </div>
          )}

          {isLogin && notice && !pending && (
            <p role="status" className="mt-4 rounded-xl border border-teal/50 bg-teal/10 px-3 py-2 text-sm font-medium text-white">
              {notice}
            </p>
          )}

          {!isLogin && !pending && (
            <p className="mt-4 flex items-center gap-2 rounded-xl border border-gold-300/40 bg-gold-300/10 px-3 py-2 text-sm font-medium text-gold-100">
              <Gift size={16} className="shrink-0 text-gold-300" /> 10,000 welcome coins on sign-up
            </p>
          )}

          {/* ------------------------------- the code a new browser answers */}
          {pending ? (
            <div className="mt-6 flex flex-col gap-3">
              <VerifyPanel
                channel={pending.channel === 'email' ? 'email' : 'phone'}
                sentTo={pending.sentTo}
                devCode={pending.devCode}
                resendIn={pending.resendIn}
                error={codeError.email ?? codeError.phone}
                onSubmit={submitLoginCode}
                onResend={async () => ({ resendIn: 60 })}
              />

              {formError && (
                <p role="alert" className="rounded-xl border border-ruby/60 bg-ruby/15 px-4 py-3 text-sm font-medium text-white">
                  {formError}
                </p>
              )}

              <button
                type="button"
                onClick={startOver}
                className="mt-1 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-haze hover:text-gold-100"
              >
                <ArrowLeft size={14} /> Start again
              </button>
            </div>
          ) : (
            <>
              <form onSubmit={onSubmit} noValidate className="mt-6 flex flex-col gap-4">
                {isLogin ? (
                  <>
                    <TextField
                      name="identifier"
                      label="Email, phone or username"
                      icon={User}
                      autoComplete="username webauthn"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={values.identifier}
                      onChange={onChange}
                      error={errors.identifier}
                      maxLength={254}
                      required
                    />
                    <TextField
                      name="password"
                      label="Password"
                      type="password"
                      icon={Lock}
                      autoComplete="current-password"
                      value={values.password}
                      onChange={onChange}
                      error={errors.password}
                      maxLength={72}
                      required
                    />
                  </>
                ) : (
                  <>
                    <TextField
                      name="username"
                      label="Username"
                      icon={User}
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      hint="3–20 letters, numbers or underscores. Shown to other players."
                      value={values.username}
                      onChange={onChange}
                      error={errors.username}
                      maxLength={20}
                      required
                    />
                    <VerifiedField
                      channel="email"
                      name="email"
                      label="Email"
                      type="email"
                      icon={AtSign}
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck={false}
                      hint="Press Verify and we'll send a one-time code."
                      value={values.email}
                      onChange={onChange}
                      proof={proofs.email}
                      onProof={(proof) => {
                        setProofs((p) => ({ ...p, email: proof }))
                        if (proof) setErrors((er) => ({ ...er, email: undefined }))
                      }}
                      error={errors.email}
                      maxLength={254}
                      required
                    />
                    <VerifiedField
                      channel="phone"
                      name="phone"
                      label="Mobile number"
                      type="tel"
                      icon={Phone}
                      autoComplete="tel-national"
                      inputMode="numeric"
                      hint="Press Verify and we'll text you a one-time code. India (+91)."
                      value={values.phone}
                      onChange={onChange}
                      proof={proofs.phone}
                      onProof={(proof) => {
                        setProofs((p) => ({ ...p, phone: proof }))
                        if (proof) setErrors((er) => ({ ...er, phone: undefined }))
                      }}
                      error={errors.phone}
                      maxLength={20}
                      required
                    />
                    <TextField
                      name="password"
                      label="Password"
                      type="password"
                      icon={Lock}
                      autoComplete="new-password"
                      value={values.password}
                      onChange={onChange}
                      error={errors.password}
                      maxLength={72}
                      required
                    >
                      <PasswordMeter password={values.password} username={values.username} email={values.email} />
                    </TextField>
                    <div>
                      <label className="flex cursor-pointer items-start gap-3 text-sm text-white/90">
                        <input
                          type="checkbox"
                          name="acceptTerms"
                          checked={values.acceptTerms}
                          onChange={onChange}
                          aria-invalid={errors.acceptTerms ? true : undefined}
                          className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-gold-400)]"
                        />
                        <span>I am 18 or older and understand coins are for entertainment only, with no cash value.</span>
                      </label>
                      {errors.acceptTerms && <p className="mt-1.5 text-sm font-medium text-pink-200">{errors.acceptTerms}</p>}
                    </div>
                  </>
                )}

                {formError && (
                  <p role="alert" className="rounded-xl border border-ruby/60 bg-ruby/15 px-4 py-3 text-sm font-medium text-white">
                    {formError}
                  </p>
                )}

                <Button type="submit" size="lg" disabled={submitting} className="mt-1 w-full">
                  {submitting && <LoaderCircle size={18} className="animate-spin" />}
                  {isLogin ? 'Sign in' : 'Create account'}
                </Button>

                {!isLogin && !(proofs.email && proofs.phone) && (
                  <p className="-mt-1 text-center text-xs text-haze">
                    Confirm your {!proofs.email && !proofs.phone ? 'email and mobile number' : !proofs.email ? 'email' : 'mobile number'} to
                    finish.
                  </p>
                )}
              </form>

              {/* The device's own fingerprint, face or screen lock. Only on
                  sign-in, and only where the browser can actually do it. */}
              {isLogin && canPasskey && (
                <>
                  <div className="my-5 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-haze">
                    <span className="h-px flex-1 bg-white/15" /> or <span className="h-px flex-1 bg-white/15" />
                  </div>
                  <Button type="button" variant="glass" size="lg" className="w-full" disabled={passkeyBusy} onClick={onPasskey}>
                    {passkeyBusy ? <LoaderCircle size={18} className="animate-spin" /> : <Fingerprint size={19} />}
                    Sign in with fingerprint
                  </Button>
                  <p className="mt-2 text-center text-xs text-haze">
                    Uses your device&apos;s fingerprint, face or screen lock. Add one from your account page first.
                  </p>
                </>
              )}
            </>
          )}

          <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-haze">
            <ShieldCheck size={14} className="text-jade" /> Encrypted password · auto-lock after 5 failed attempts
          </p>
        </GlassCard>
        <p className="mt-5 text-center text-xs text-haze/80">{SITE.disclaimer}</p>
      </motion.div>
    </section>
  )
}
