// Firebase Authentication + Realtime Database over plain REST (no SDK: small, and no permanent
// connection, so the free plan's connection limit doesn't matter). Used by student accounts,
// the blog and the admin panel's Students and Blog pages. Who may read or write what is decided
// by the security rules in database.rules.json, not by this code.
//
// Database layout:
//   usernames/<name>          { uid, email }  login name -> sign-in email (public: one name at a time)
//   students/<uid>            profile (owner and admins only), verified: false until an admin approves
//   blog/published/<id>       public posts (admins write)
//   blog/pending/<uid>/<id>   students' posts waiting for review (author and admins)
//   admins/<uid>              true, added by hand in the Firebase console
//
// Students log in with a username. Their Firebase account uses a made-up address
// (s<random>@students.example.com, never emailed); the real email, if given, is only in the profile.
import { FIREBASE } from '../config.js'

const KEY = FIREBASE.apiKey
export const ENABLED = !!(KEY && FIREBASE.db)
const AUTH = 'https://identitytoolkit.googleapis.com/v1/accounts'
const TOKEN = 'https://securetoken.googleapis.com/v1/token'

export class FbError extends Error {
  constructor(code, message) { super(message || code); this.code = code }
}

const MESSAGES = {
  EMAIL_EXISTS: 'This username is already taken.',
  INVALID_LOGIN_CREDENTIALS: 'Wrong username or password.',
  INVALID_PASSWORD: 'Wrong username or password.',
  EMAIL_NOT_FOUND: 'Wrong username or password.',
  USER_DISABLED: 'This account has been turned off.',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'Too many tries. Wait a few minutes and try again.',
  OPERATION_NOT_ALLOWED: 'Accounts are not switched on yet (Firebase: Email/Password sign-in is off).',
  CREDENTIAL_TOO_OLD_LOGIN_AGAIN: 'Please log out, log in again, and retry.',
  TOKEN_EXPIRED: 'Please log in again.',
  'Permission denied': 'Not allowed.',
}
const message = (code) => MESSAGES[code] || MESSAGES[code?.split(' ')[0]] || (code?.startsWith('WEAK_PASSWORD') ? 'The password is too weak (at least 8 characters).' : code)

async function authCall(action, body) {
  let res
  try {
    res = await fetch(`${AUTH}:${action}?key=${KEY}`, {
      // Sends the normal Referer (the site address, never the #page): an API key limited to this site needs it.
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    })
  } catch { throw new FbError('NETWORK', 'No internet connection. Try again.') }
  const json = await res.json().catch(() => ({}))
  if (!res.ok) { const code = json.error?.message || `HTTP ${res.status}`; throw new FbError(code, message(code)) }
  return json
}

/* ---------- Sessions (one per store: students in localStorage, admin panel in sessionStorage) ---------- */

export function sessionStore(storage, key) {
  const read = () => { try { return JSON.parse(window[storage].getItem(key)) } catch { return null } }
  const write = (s) => { try { if (s) window[storage].setItem(key, JSON.stringify(s)); else window[storage].removeItem(key) } catch { /* blocked */ } }
  const listeners = new Set()
  let refreshing = null
  const store = {
    get: read,
    set(s) { write(s); listeners.forEach((f) => f(s)) },
    subscribe(f) { listeners.add(f); return () => listeners.delete(f) },
    // A valid ID token (refreshed when it has under 5 minutes left), or null when logged out.
    async token() {
      const s = read()
      if (!s) return null
      if (s.expires - Date.now() > 5 * 60 * 1000) return s.idToken
      refreshing ||= (async () => {
        try {
          const res = await fetch(`${TOKEN}?key=${KEY}`, {
            method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: s.refreshToken }),
          })
          const json = await res.json().catch(() => ({}))
          if (!res.ok) {
            const code = json.error?.message || ''
            // Only a rejected refresh logs out; being offline keeps the session.
            if (res.status === 400) store.set(null)
            throw new FbError(code || 'TOKEN_EXPIRED', message(code || 'TOKEN_EXPIRED'))
          }
          const next = { ...s, idToken: json.id_token, refreshToken: json.refresh_token, expires: Date.now() + Number(json.expires_in) * 1000 }
          write(next)
          return next.idToken
        } catch (e) {
          if (e instanceof FbError) throw e
          throw new FbError('NETWORK', 'No internet connection. Try again.')
        } finally { refreshing = null }
      })()
      return refreshing
    },
  }
  return store
}

const fromAuth = (json, extra) => ({ uid: json.localId, idToken: json.idToken, refreshToken: json.refreshToken,
  expires: Date.now() + Number(json.expiresIn || 3600) * 1000, ...extra })

/* ---------- Database ---------- */

// REST call on a database path. auth: a session store (its token is sent) or null (public read).
export async function db(path, { method = 'GET', body, auth, query = '' } = {}) {
  const token = auth ? await auth.token() : null
  const params = new URLSearchParams(query)
  if (token) params.set('auth', token)
  let res
  try {
    res = await fetch(`${FIREBASE.db}/${path}.json?${params}`, {
      method, cache: 'no-store', referrerPolicy: 'no-referrer',
      ...(body !== undefined ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
    })
  } catch { throw new FbError('NETWORK', 'No internet connection. Try again.') }
  const json = await res.json().catch(() => null)
  if (!res.ok) {
    const code = json?.error || `HTTP ${res.status}`
    throw new FbError(code, res.status === 401 || res.status === 403 ? 'Not allowed.' : message(code))
  }
  return json
}
export const SERVER_TIME = { '.sv': 'timestamp' }

/* ---------- Accounts ---------- */

export const USERNAME_RE = /^[a-z0-9_.]{3,20}$/
export const normalUsername = (u) => String(u || '').trim().toLowerCase()
const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 16)

// Is a username free? (true / false; throws when offline)
export async function usernameFree(username) {
  return !(await db(`usernames/${normalUsername(username)}`))
}

// Create a student account and its profile (verified: false). -> session
export async function signUp(store, username, password, profile) {
  const name = normalUsername(username)
  if (!USERNAME_RE.test(name)) throw new FbError('BAD_USERNAME', 'Username: 3–20 letters (a–z), numbers, dot or underscore.')
  if (await db(`usernames/${name}`)) throw new FbError('EMAIL_EXISTS', message('EMAIL_EXISTS'))
  const email = `s${randomId()}@students.example.com`
  const json = await authCall('signUp', { email, password, returnSecureToken: true })
  const session = fromAuth(json, { username: name })
  const temp = sessionStore('sessionStorage', 'mhs-signup-temp')
  temp.set(session)
  try {
    // One request: the name is claimed and the profile saved together, or neither.
    await db('', { method: 'PATCH', auth: temp, body: {
      [`usernames/${name}`]: { uid: session.uid, email },
      [`students/${session.uid}`]: { ...profile, username: name, verified: false, createdAt: SERVER_TIME },
    } })
  } catch (e) {
    await authCall('delete', { idToken: session.idToken }).catch(() => {})
    temp.set(null)
    throw e.code === 'Permission denied' ? new FbError('EMAIL_EXISTS', message('EMAIL_EXISTS')) : e
  }
  temp.set(null)
  store.set(session)
  return session
}

// Username (students) or email (admins, accounts made in the Firebase console).
export async function signIn(store, login, password) {
  let email = String(login || '').trim()
  let username = ''
  if (!email.includes('@')) {
    username = normalUsername(email)
    const entry = USERNAME_RE.test(username) ? await db(`usernames/${username}`) : null
    if (!entry?.email) throw new FbError('INVALID_LOGIN_CREDENTIALS', message('INVALID_LOGIN_CREDENTIALS'))
    email = entry.email
  }
  const json = await authCall('signInWithPassword', { email, password, returnSecureToken: true })
  const session = fromAuth(json, { username, email: json.email })
  store.set(session)
  return session
}

export async function changePassword(store, password) {
  const s = store.get()
  const json = await authCall('update', { idToken: await store.token(), password, returnSecureToken: true })
  store.set({ ...s, ...fromAuth(json, { username: s.username, email: s.email }) })
}

// Delete everything of this student, then the login itself. The username becomes free again.
export async function deleteOwnAccount(store) {
  const s = store.get()
  const profile = await db(`students/${s.uid}`, { auth: store }).catch(() => null)
  const name = profile?.username || s.username
  await db('', { method: 'PATCH', auth: store, body: {
    [`blog/pending/${s.uid}`]: null,
    [`students/${s.uid}`]: null,
    ...(name ? { [`usernames/${name}`]: null } : {}),
  } })
  // The profile and username are gone now. If Firebase refuses to delete the bare login (for example
  // CREDENTIAL_TOO_OLD_LOGIN_AGAIN after a long time logged in), it is left unused: log out anyway.
  try { await authCall('delete', { idToken: await store.token() }) } catch { /* empty login stays */ }
  store.set(null)
}
