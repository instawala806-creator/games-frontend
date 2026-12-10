// Mirrors the server's password policy (backend/src/security/passwordPolicy.js)
// so players see the rules as they type. The server is still the authority.
export const PASSWORD_MIN = 10

export function passwordChecks(password, { username = '', email = '' } = {}) {
  const lower = password.toLowerCase()
  const name = username.toLowerCase()
  const local = email.toLowerCase().split('@')[0]
  const personal = (name.length >= 3 && lower.includes(name)) || (local.length >= 3 && lower.includes(local))
  return [
    { label: `${PASSWORD_MIN}+ characters`, ok: password.length >= PASSWORD_MIN },
    { label: 'Upper & lowercase', ok: /[a-z]/.test(password) && /[A-Z]/.test(password) },
    { label: 'A number', ok: /[0-9]/.test(password) },
    { label: 'Not your name', ok: password.length > 0 && !personal },
  ]
}

export function passwordScore(password, ctx) {
  if (!password) return 0
  const checks = passwordChecks(password, ctx)
  let score = checks.filter((c) => c.ok).length // 0–4
  if (password.length >= 14 && /[^A-Za-z0-9]/.test(password) && score === 4) score = 5
  return score
}

export const SCORE_LABELS = ['', 'Very weak', 'Weak', 'Fair', 'Good', 'Strong']
