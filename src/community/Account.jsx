// Student accounts: #login, #signup, #account, #account/write, #account/edit/<id>.
import { useEffect, useState } from 'react'
import { SCHOOL } from '../config.js'
import Icon from '../Icon.jsx'
import { ENABLED, signIn, signUp, changePassword, deleteOwnAccount } from './firebase.js'
import { student, useSession, useProfile } from './session.js'
import { myPending, savePending, deletePending, checkPost, newPostId, usePublished, clearBlogCache, TITLE_MAX, BODY_MAX } from './blog.js'
import { useS } from './strings.js'
import Beta from '../Beta.jsx'
import './community.css'

const CLASSES = ['6', '7', '8', '9', '10']
const SECTIONS = ['science', 'humanities', 'commerce']
const ascii = (v) => String(v || '').replace(/[\u09E6-\u09EF]/g, (d) => String(d.charCodeAt(0) - 0x09e6))
const normalPhone = (v) => ascii(v).replace(/[\s-]/g, '').replace(/^\+?88/, '')
const go = (h) => { window.location.hash = h }

function Hero({ icon, title, intro }) {
  const { s } = useS()
  return (
    <section className="c-hero info-hero">
      <span className="info-hero-icon" aria-hidden><Icon name={icon} /></span>
      <div><h2>{title}<Beta label={s('beta')} /></h2>{intro && <p>{intro}</p>}</div>
    </section>
  )
}

function Off() {
  const { s } = useS()
  return <section className="card cm-off"><Icon name="lock" /><div><b>{s('off')}</b><p className="muted">{s('offSub')}</p></div></section>
}

const Field = ({ label, hint, children, wide }) => (
  <label className={`cm-field ${wide ? 'wide' : ''}`}>
    <span>{label}{hint && <small className="muted"> {hint}</small>}</span>
    {children}
  </label>
)

/* ---------------- Login ---------------- */

export function Login() {
  const { s } = useS()
  const session = useSession()
  const [form, setForm] = useState({ login: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { if (session) go('#account') }, [session])
  if (!ENABLED) return <div className="info-page"><Hero icon="user" title={s('login')} /><Off /></div>

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setErr('')
    try { await signIn(student, form.login, form.password) } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <div className="info-page cm-narrow">
      <Hero icon="user" title={s('login')} intro={s('loginIntro')} />
      <form className="card cm-form" onSubmit={submit}>
        <Field label={s('username')} wide>
          <input autoComplete="username" autoCapitalize="none" spellCheck="false" required value={form.login}
            onChange={(e) => setForm({ ...form, login: e.target.value })} />
        </Field>
        <Field label={s('password')} wide>
          <input type="password" autoComplete="current-password" required value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        {err && <p className="alert bad wide" role="alert">{err}</p>}
        <button type="submit" className="wide" disabled={busy}>{busy ? s('loggingIn') : s('logIn')}</button>
        <p className="muted small wide">{s('noAccount')} <a href="#signup">{s('signupLink')}</a></p>
        <p className="muted small wide">{s('forgot')}</p>
      </form>
    </div>
  )
}

/* ---------------- Sign-up ---------------- */

const EMPTY = { username: '', password: '', password2: '', name: '', father: '', role: 'student', class: '', section: '', email: '', phone: '', agree: false }

function validate(f) {
  if (f.name.trim().length < 2 || f.father.trim().length < 2) return 'needName'
  if (f.role === 'student' && !CLASSES.includes(f.class)) return 'needClass'
  if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return 'badEmail'
  if (f.phone.trim() && !/^01[3-9]\d{8}$/.test(normalPhone(f.phone))) return 'badPhone'
  if (f.password.length < 8) return 'shortPw'
  if (f.password !== f.password2) return 'mismatch'
  if (!f.agree) return 'needAgree'
  return ''
}

export function Signup() {
  const { s } = useS()
  const session = useSession()
  const [f, setF] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { if (session && !busy) go('#account') }, [session, busy])
  if (!ENABLED) return <div className="info-page"><Hero icon="user" title={s('signup')} /><Off /></div>
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const senior = f.role === 'student' && (f.class === '9' || f.class === '10')

  const submit = async (e) => {
    e.preventDefault()
    const bad = validate(f)
    if (bad) { setErr(s(bad)); return }
    setBusy(true); setErr('')
    try {
      const profile = {
        name: f.name.trim(), father: f.father.trim(), role: f.role,
        class: f.role === 'student' ? f.class : '', section: senior ? f.section : '',
        email: f.email.trim(), phone: f.phone.trim() ? normalPhone(f.phone) : '',
      }
      await signUp(student, f.username, f.password, profile)
      go('#account')
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }

  const agree = s('agree').split(/(\{terms\}|\{privacy\})/).map((part, i) => (part === '{terms}' ? <a key={i} href="#terms" target="_blank">{s('terms')}</a>
    : part === '{privacy}' ? <a key={i} href="#privacy" target="_blank">{s('privacy')}</a> : part))

  return (
    <div className="info-page cm-narrow">
      <Hero icon="user" title={s('signup')} intro={s('signupIntro')} />
      <form className="card cm-form" onSubmit={submit} noValidate>
        <p className="alert warn wide cm-beta"><span><Beta label={s('beta')} /> {s('betaNote')}</span></p>
        <Field label={s('name')}><input autoComplete="name" required maxLength={60} value={f.name} onChange={set('name')} /></Field>
        <Field label={s('father')}><input required maxLength={60} value={f.father} onChange={set('father')} /></Field>
        <fieldset className="cm-field wide cm-radios">
          <legend>{s('role')}</legend>
          {[['student', 'roleStudent'], ['ex', 'roleEx']].map(([v, k]) => (
            <label key={v}><input type="radio" name="role" value={v} checked={f.role === v} onChange={set('role')} /> {s(k)}</label>
          ))}
        </fieldset>
        {f.role === 'student' && (
          <Field label={s('class')}>
            <select required value={f.class} onChange={set('class')}>
              <option value="">{s('chooseClass')}</option>
              {CLASSES.map((c) => <option key={c} value={c}>{s('classN', { c })}</option>)}
            </select>
          </Field>
        )}
        {senior && (
          <Field label={s('section')} hint={s('sectionHint')}>
            <select value={f.section} onChange={set('section')}>
              <option value="">{s('noSection')}</option>
              {SECTIONS.map((x) => <option key={x} value={x}>{s(x)}</option>)}
            </select>
          </Field>
        )}
        <Field label={s('email')} hint={s('optional')}><input type="email" autoComplete="email" maxLength={99} value={f.email} onChange={set('email')} /></Field>
        <Field label={s('phone')} hint={s('optional')}><input type="tel" autoComplete="tel" inputMode="tel" maxLength={16} value={f.phone} onChange={set('phone')} /></Field>
        <p className="muted small wide cm-private"><Icon name="lock" /> {s('privateHint')}</p>
        <Field label={s('username')} wide>
          <input autoComplete="username" autoCapitalize="none" spellCheck="false" required maxLength={20} value={f.username}
            onChange={(e) => setF({ ...f, username: e.target.value.toLowerCase().replace(/\s/g, '') })} />
          <small className="muted">{s('usernameHint')}</small>
        </Field>
        <Field label={s('password')} hint={s('passwordHint')}><input type="password" autoComplete="new-password" required value={f.password} onChange={set('password')} /></Field>
        <Field label={s('password2')}><input type="password" autoComplete="new-password" required value={f.password2} onChange={set('password2')} /></Field>
        <label className="cm-check wide"><input type="checkbox" checked={f.agree} onChange={set('agree')} /> <span>{agree}</span></label>
        {err && <p className="alert bad wide" role="alert">{err}</p>}
        <button type="submit" className="wide" disabled={busy}>{busy ? s('creating') : s('createAccount')}</button>
        <p className="muted small wide">{s('haveAccount')} <a href="#login">{s('loginLink')}</a></p>
      </form>
    </div>
  )
}

/* ---------------- Account ---------------- */

function MailAdmin({ profile }) {
  const { s } = useS()
  if (!SCHOOL.email) return null
  const body = s('mailBody', { u: profile.username, n: profile.name, f: profile.father,
    c: profile.role === 'ex' ? 'Ex-student' : `${profile.class}${profile.section ? ` (${profile.section})` : ''}` })
  const href = `mailto:${SCHOOL.email}?subject=${encodeURIComponent(s('mailSubject'))}&body=${encodeURIComponent(body)}`
  return (
    <div className="cm-mail">
      <a className="btn btn-green" href={href}><Icon name="email" /> {s('sendEmail')}</a>
      <b className="cm-mail-addr">{SCHOOL.email}</b>
    </div>
  )
}

function PostForm({ session, profile, existing, onDone }) {
  const { s } = useS()
  const [title, setTitle] = useState(existing?.title || '')
  const [body, setBody] = useState(existing?.body || '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    const bad = checkPost(title, body)
    if (bad) { setErr(s(bad)); return }
    setBusy(true); setErr('')
    try {
      await savePending(student, session.uid, existing?.id || newPostId(), { title, body }, existing)
      onDone(s('sent'))
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  if (!profile.verified) return null
  return (
    <form className="card cm-form" onSubmit={submit}>
      <h3 className="wide">{existing ? s('edit') : s('writePost')}</h3>
      <Field label={s('postTitle')} wide><input required maxLength={TITLE_MAX} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
      <Field label={s('postBody')} wide>
        <textarea required rows={12} maxLength={BODY_MAX} value={body} onChange={(e) => setBody(e.target.value)} />
        <small className="muted">{s('postHint')}</small>
      </Field>
      {err && <p className="alert bad wide" role="alert">{err}</p>}
      <div className="cm-row wide">
        <button type="button" className="secondary" onClick={() => onDone('')}>{s('cancel')}</button>
        <button type="submit" disabled={busy}>{busy ? s('sending') : existing ? s('save') : s('submit')}</button>
      </div>
    </form>
  )
}

function MyPosts({ session, onEdit, refresh }) {
  const { s, date } = useS()
  const [pending, setPending] = useState(null)
  const [err, setErr] = useState('')
  const published = usePublished().posts?.filter((p) => p.authorUid === session.uid) || []
  useEffect(() => {
    let cancelled = false
    myPending(student, session.uid).then((p) => !cancelled && setPending(p)).catch((e) => !cancelled && setErr(e.message))
    return () => { cancelled = true }
  }, [session.uid, refresh])
  const remove = async (id) => {
    if (!window.confirm(`${s('delete')}?`)) return
    try { await deletePending(student, session.uid, id); setPending((p) => p.filter((x) => x.id !== id)) } catch (e) { setErr(e.message) }
  }
  if (err) return <p className="alert bad">{err}</p>
  if (!pending) return <p className="muted">{s('loading')}</p>
  const all = [...pending.map((p) => ({ ...p, st: p.status === 'rejected' ? 'rejected' : 'pending' })), ...published.map((p) => ({ ...p, st: 'published' }))]
  if (!all.length) return <p className="muted">{s('noPosts')}</p>
  return (
    <ul className="cm-posts">
      {all.map((p) => (
        <li key={`${p.st}-${p.id}`} className={`cm-post ${p.st}`}>
          <div>
            <b>{p.title}</b>
            <small className="muted">{date(p.publishedAt || p.updatedAt || p.createdAt)}</small>
            <span className={`cm-badge ${p.st}`}>{s(p.st === 'published' ? 'statusPublished' : p.st === 'rejected' ? 'statusRejected' : 'statusPending')}</span>
            {p.note && <p className="cm-note"><b>{s('note')}:</b> {p.note}</p>}
          </div>
          <div className="cm-row">
            {p.st === 'published' ? <a className="cm-linkbtn" href={`#blog/${p.id}`}>{s('view')}</a> : (
              <>
                <button className="secondary" onClick={() => onEdit(p)}>{s('edit')}</button>
                <button className="secondary danger" onClick={() => remove(p.id)}>{s('delete')}</button>
              </>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}

function Settings() {
  const { s } = useS()
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)
  const change = async (e) => {
    e.preventDefault()
    if (pw.length < 8) { setMsg({ bad: true, text: s('shortPw') }); return }
    setBusy(true)
    try { await changePassword(student, pw); setPw(''); setMsg({ text: s('pwChanged') }) } catch (x) { setMsg({ bad: true, text: x.message }) } finally { setBusy(false) }
  }
  const del = async () => {
    if (!window.confirm(s('deleteConfirm'))) return
    setBusy(true)
    try { await deleteOwnAccount(student); clearBlogCache(); window.alert(s('deleted')); go('#home') } catch (x) { setMsg({ bad: true, text: x.message }) } finally { setBusy(false) }
  }
  return (
    <details className="card cm-settings">
      <summary>{s('changePw')} · {s('deleteAccount')}</summary>
      <form className="cm-form" onSubmit={change}>
        <Field label={s('newPw')} hint={s('passwordHint')}><input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
        <div className="cm-row"><button type="submit" disabled={busy}>{s('changePw')}</button></div>
        {msg && <p className={`alert ${msg.bad ? 'bad' : 'ok'} wide`} role="status">{msg.text}</p>}
      </form>
      <button className="secondary danger" disabled={busy} onClick={del}><Icon name="trash" /> {s('deleteAccount')}</button>
    </details>
  )
}

export function Account({ sub = '' }) {
  const { s } = useS()
  const session = useSession()
  const { status, profile, error, reload } = useProfile(session)
  const [editing, setEditing] = useState(null)
  const [flash, setFlash] = useState('')
  const [refresh, setRefresh] = useState(0)
  useEffect(() => { if (ENABLED && !session) go('#login') }, [session])
  if (!ENABLED) return <div className="info-page"><Hero icon="user" title={s('myAccount')} /><Off /></div>
  if (!session) return null
  if (status === 'loading') return <section className="card" aria-busy="true"><div className="skeleton h" /><div className="skeleton" /></section>
  const logout = <button className="secondary" onClick={() => student.set(null)}><Icon name="signout" /> {s('logout')}</button>
  if (status === 'error' || !profile) {
    return (
      <div className="info-page cm-narrow">
        <section className="card"><p className="alert bad">{error || s('missingProfile')}</p>
          <div className="cm-row">{status === 'error' && <button onClick={reload}>{s('retry')}</button>}{logout}</div></section>
      </div>
    )
  }
  const writing = profile.verified && (sub === 'write' || editing)
  const done = (msg) => { setEditing(null); setFlash(msg); setRefresh((n) => n + 1); if (sub) go('#account') }
  return (
    <div className="info-page cm-narrow">
      <section className="card cm-me">
        <span className="cm-avatar" aria-hidden>{profile.name.charAt(0)}</span>
        <div>
          <h2>{profile.name}<Beta label={s('beta')} /></h2>
          <p className="muted">@{profile.username} · {profile.role === 'ex' ? s('exStudent') : s('classN', { c: profile.class })}
            {profile.section ? ` · ${s(profile.section)}` : ''}</p>
        </div>
        {logout}
      </section>

      {profile.verified ? (
        <section className="card cm-status ok">
          <Icon name="check" /><div><b>{s('verifiedTitle')}</b><p>{s('verifiedText')}</p></div>
        </section>
      ) : (
        <section className="card cm-status wait">
          <Icon name="waiting" /><div><b>{s('pendingTitle')}</b><p>{s('pendingText')}</p><MailAdmin profile={profile} /></div>
        </section>
      )}

      {flash && <p className="alert ok" role="status">{flash}</p>}
      {writing ? <PostForm key={editing?.id || 'new'} session={session} profile={profile} existing={editing} onDone={done} /> : profile.verified && (
        <div className="cm-row"><button onClick={() => { setFlash(''); go('#account/write') }}><Icon name="edit" /> {s('writePost')}</button></div>
      )}

      <section className="card">
        <h3>{s('myPosts')}</h3>
        <MyPosts session={session} refresh={refresh} onEdit={(p) => { setFlash(''); setEditing(p); window.scrollTo({ top: 0 }) }} />
      </section>
      <Settings />
    </div>
  )
}

