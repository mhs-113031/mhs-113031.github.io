// Admin panel pages that use the Firebase database (Students, Blog) need a second sign-in:
// the GitHub token can't open it. The admin's Firebase account is made in the Firebase console
// (Authentication → Add user) and marked as admin there (Realtime Database: admins/<uid> = true).
import { useEffect, useState } from 'react'
import Icon from '../Icon.jsx'
import { ENABLED, signIn, db } from '../community/firebase.js'
import { fbAdmin } from './communityApi.js'
import { useSession } from '../community/session.js'

function Setup() {
  return (
    <section className="card pe-help">
      <Icon name="info" />
      <div className="small">
        <p><b>Student accounts and the blog are not switched on yet.</b></p>
        <p>They need the Firebase Web API key in <code>src/config.js</code> (FIREBASE.apiKey), Email/Password sign-in turned on in the
          Firebase console, and the security rules from <code>database.rules.json</code>.</p>
      </div>
    </section>
  )
}

export default function FirebaseGate({ children }) {
  const session = useSession(fbAdmin)
  const [admin, setAdmin] = useState({ status: 'checking' })
  const [form, setForm] = useState({ email: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const uid = session?.uid

  useEffect(() => {
    if (!uid) return
    let cancelled = false
    db(`admins/${uid}`, { auth: fbAdmin })
      .then((v) => !cancelled && setAdmin({ status: v === true ? 'yes' : 'no' }))
      .catch((e) => !cancelled && setAdmin({ status: e.code === 'Permission denied' ? 'no' : 'error', error: e.message }))
    return () => { cancelled = true }
  }, [uid])

  if (!ENABLED) return <Setup />
  if (!session) {
    const submit = async (e) => {
      e.preventDefault()
      setBusy(true); setErr('')
      try { await signIn(fbAdmin, form.email, form.password); setAdmin({ status: 'checking' }) } catch (x) { setErr(x.message) } finally { setBusy(false) }
    }
    return (
      <form className="card a-signin fb-signin" onSubmit={submit}>
        <h2>Sign in to the student database</h2>
        <p className="muted small">Students and the blog are kept in Firebase. Use the admin email and password made in the Firebase console
          (not your GitHub token). You stay signed in until this tab is closed.</p>
        <label htmlFor="fb-email">Email</label>
        <input id="fb-email" type="email" autoComplete="username" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <label htmlFor="fb-pw">Password</label>
        <input id="fb-pw" type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        {err && <p className="alert bad">{err}</p>}
        <button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    )
  }
  const signOut = <button className="secondary" onClick={() => fbAdmin.set(null)}><Icon name="signout" /> Sign out of Firebase</button>
  if (admin.status === 'checking') return <section className="card"><p className="muted">Checking admin access…</p></section>
  if (admin.status !== 'yes') {
    return (
      <section className="card fb-signin">
        <h2>{admin.status === 'error' ? 'Could not check access' : 'This account is not an admin'}</h2>
        {admin.status === 'error' ? <p className="alert bad">{admin.error}</p> : (
          <p className="small">In the Firebase console open <b>Realtime Database → Data</b>, add a key <code>admins</code> with a child
            <code> {uid}</code> set to <code>true</code>, then sign in again.</p>
        )}
        <div className="a-row">{signOut}</div>
      </section>
    )
  }
  return (
    <>
      {children}
      <div className="fb-foot muted small">Signed in to Firebase as {session.email || 'admin'} · {signOut}</div>
    </>
  )
}
