import {
  WebAuthnAbortService,
  browserSupportsWebAuthn,
  platformAuthenticatorIsAvailable,
  startAuthentication,
  startRegistration,
} from '@simplewebauthn/browser'
import { api } from './api'

/**
 * Passkeys from the page's side: ask the server for a challenge, hand it to
 * the browser, send back what the device signed.
 *
 * The device's own screen lock does the unlocking — a fingerprint, a face, a
 * PIN — and the key it unlocks never leaves it. Nothing here ever sees a
 * biometric, and nothing here could send one anywhere.
 */

export const passkeysSupported = () => browserSupportsWebAuthn()

/**
 * Whether this browser can actually complete a passkey, rather than merely
 * knowing the words. A browser can support WebAuthn and still have nothing
 * to sign with — no fingerprint reader, no screen lock, a stripped-down or
 * automated profile — and there the prompt never appears and the promise
 * never settles. We ask first, and hide the button when the answer is no.
 */
export async function passkeysUsable() {
  if (!browserSupportsWebAuthn()) return false
  try {
    return await platformAuthenticatorIsAvailable()
  } catch {
    return false
  }
}

/**
 * The browser is supposed to give up on its own, and mostly does. When it
 * does not, nothing ever comes back and the button spins for ever, so we
 * end the ceremony ourselves and treat it as a cancellation.
 */
const CEREMONY_TIMEOUT = 75_000

function withTimeout(promise) {
  let timer
  const bail = new Promise((_, reject) => {
    timer = setTimeout(() => {
      WebAuthnAbortService.cancelCeremony()
      const err = new Error('Your device did not answer in time.')
      err.name = 'AbortError'
      reject(err)
    }, CEREMONY_TIMEOUT)
  })
  return Promise.race([promise, bail]).finally(() => clearTimeout(timer))
}

/** A friendly, non-identifying name for the key, so a list is readable. */
function deviceLabel() {
  const ua = navigator.userAgent
  if (/iPhone|iPad/.test(ua)) return 'iPhone or iPad'
  if (/Android/.test(ua)) return 'Android device'
  if (/Macintosh/.test(ua)) return 'Mac'
  if (/Windows/.test(ua)) return 'Windows PC'
  return 'This device'
}

/** Adds a passkey to the account that is already signed in. */
export async function addPasskey(label) {
  const { options } = await api('/auth/passkey/register/start', { method: 'POST' })
  const response = await withTimeout(startRegistration({ optionsJSON: options }))
  const { passkey } = await api('/auth/passkey/register/finish', {
    method: 'POST',
    body: { response, label: label || deviceLabel() },
  })
  return passkey
}

/** Signs in with whichever passkey the browser holds for this site. */
export async function signInWithPasskey(extra = {}) {
  const { options } = await api('/auth/passkey/login/start', { method: 'POST' })
  const response = await withTimeout(startAuthentication({ optionsJSON: options }))
  const { user } = await api('/auth/passkey/login/finish', { method: 'POST', body: { response, ...extra } })
  return user
}

/** What the browser says when the person simply changed their mind. */
export const wasCancelled = (err) =>
  err?.name === 'NotAllowedError' || err?.name === 'AbortError' || /cancel|timed out/i.test(err?.message ?? '')
