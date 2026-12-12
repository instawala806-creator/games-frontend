import FingerprintJS from '@fingerprintjs/fingerprintjs'

/**
 * The browser's own identifier, from FingerprintJS.
 *
 * It survives a cleared cache and private mode, which is what makes "we have
 * seen this browser before" worth saying at all. It is computed here, in the
 * page, so it is not a secret and the server never treats it as one: it is
 * half of a pair, the other half being an httpOnly cookie the server issued.
 *
 * Everything about it is best-effort. An ad blocker, a privacy browser or a
 * plain old script failure means no identifier, and every call site has to
 * carry on without one — a sign-in that cannot be fingerprinted still works,
 * it is just treated as a browser nobody has seen.
 */

let pending = null

export function visitorId({ timeout = 4000 } = {}) {
  pending ??= Promise.race([
    FingerprintJS.load()
      .then((fp) => fp.get())
      .then((r) => r.visitorId || null),
    new Promise((resolve) => setTimeout(() => resolve(null), timeout)),
  ]).catch(() => null)
  return pending
}

/** Adds the identifier to a request body, or leaves the body alone. */
export async function withVisitor(body = {}) {
  const id = await visitorId()
  return id ? { ...body, visitorId: id } : body
}
