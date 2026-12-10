import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { motion } from 'motion/react'
import { AtSign, Gift, LoaderCircle, Lock, ShieldCheck, User } from 'lucide-react'
import { useAuth } from './useAuth'
import Button from '../../design/ui/Button'
import GlassCard from '../../design/ui/GlassCard'
import TextField from '../../design/ui/TextField'
import { LogoMark } from '../../design/ui/Logo'
import PasswordMeter from './PasswordMeter'
import { passwordChecks } from './passwordStrength'
import { SITE } from '../../config/site'
import { cn } from '../../design/ui/cn'

const EMPTY = { login: { identifier: '', password: '' }, register: { username: '', email: '', password: '', acceptTerms: false } }

export default function AuthPage({ mode }) {
  const isLogin = mode === 'login'
  const { status, notice, login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from ?? '/lobby'

  const [values, setValues] = useState(EMPTY[mode])
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (status === 'authenticated' && !submitting) return <Navigate to={from} replace />

  const onChange = (e) => {
    const { name, value, type, checked } = e.target
    setValues((v) => ({ ...v, [name]: type === 'checkbox' ? checked : value }))
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }))
    if (formError) setFormError('')
  }

  const validate = () => {
    const e = {}
    if (isLogin) {
      if (!values.identifier.trim()) e.identifier = 'Enter your email or username.'
      if (!values.password) e.password = 'Enter your password.'
    } else {
      if (!/^[A-Za-z0-9_]{3,20}$/.test(values.username.trim())) e.username = '3–20 letters, numbers or underscores.'
      if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) e.email = 'Enter a valid email address.'
      const failed = passwordChecks(values.password, values).find((c) => !c.ok)
      if (failed) e.password = `Password needs: ${failed.label.toLowerCase()}.`
      if (!values.acceptTerms) e.acceptTerms = 'Please confirm you are 18+ and accept the terms.'
    }
    return e
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    const local = validate()
    if (Object.keys(local).length) {
      setErrors(local)
      return
    }
    setSubmitting(true)
    setErrors({})
    setFormError('')
    try {
      await (isLogin ? login(values) : register(values))
      navigate(from, { replace: true })
    } catch (err) {
      if (err.code === 'EMAIL_TAKEN') setErrors({ email: err.message })
      else if (err.code === 'USERNAME_TAKEN') setErrors({ username: err.message })
      else if (err.fields) setErrors(err.fields)
      else setFormError(err.message)
      setSubmitting(false)
    }
  }

  return (
    <section className="mx-auto flex min-h-[calc(100dvh-10rem)] max-w-md flex-col justify-center px-4 py-8 sm:px-5 sm:py-12">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
        <GlassCard className="p-6 sm:p-9">
          <div className="flex flex-col items-center text-center">
            <LogoMark className="h-14 w-14" />
            <h1 className="mt-4 font-display text-2xl font-semibold text-gold-100 sm:text-3xl">
              {isLogin ? 'Welcome back' : 'Create your account'}
            </h1>
            <p className="mt-2 text-sm text-haze">
              {isLogin ? 'Sign in with your email or username.' : 'Free to join. Coins are virtual and have no cash value.'}
            </p>
          </div>

          {/* Sign in / Sign up switch */}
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

          {isLogin && notice && (
            <p role="status" className="mt-4 rounded-xl border border-neon-cyan/50 bg-neon-cyan/10 px-3 py-2 text-sm font-medium text-white">
              {notice}
            </p>
          )}

          {!isLogin && (
            <p className="mt-4 flex items-center gap-2 rounded-xl border border-gold-300/40 bg-gold-300/10 px-3 py-2 text-sm font-medium text-gold-100">
              <Gift size={16} className="shrink-0 text-gold-300" /> 10,000 welcome coins on sign-up
            </p>
          )}

          <form onSubmit={onSubmit} noValidate className="mt-6 flex flex-col gap-4">
            {isLogin ? (
              <>
                <TextField
                  name="identifier"
                  label="Email or username"
                  icon={User}
                  autoComplete="username"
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
                <TextField
                  name="email"
                  label="Email"
                  type="email"
                  icon={AtSign}
                  autoComplete="email"
                  value={values.email}
                  onChange={onChange}
                  error={errors.email}
                  maxLength={254}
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
              <p role="alert" className="rounded-xl border border-neon-pink/60 bg-neon-pink/15 px-4 py-3 text-sm font-medium text-white">
                {formError}
              </p>
            )}

            <Button type="submit" size="lg" disabled={submitting} className="mt-1 w-full">
              {submitting && <LoaderCircle size={18} className="animate-spin" />}
              {isLogin ? 'Sign in' : 'Create account'}
            </Button>
          </form>

          <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-haze">
            <ShieldCheck size={14} className="text-neon-lime" /> Encrypted password · auto-lock after 5 failed attempts
          </p>
        </GlassCard>
        <p className="mt-5 text-center text-xs text-haze/80">{SITE.disclaimer}</p>
      </motion.div>
    </section>
  )
}
