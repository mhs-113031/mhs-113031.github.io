// Student accounts: #login, #signup, and the student area #account (overview),
// #account/posts, #account/write, #account/write/<id> (edit a post), #account/settings.
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { SCHOOL } from '../config.js'
import Icon from '../Icon.jsx'
import Beta from '../Beta.jsx'
import { ENABLED, signIn, signUp, changePassword, deleteOwnAccount, usernameFree, USERNAME_RE, normalUsername } from './firebase.js'
import { student, useSession, useProfile } from './session.js'
import { myPending, savePending, deletePending, checkPost, newPostId, usePublished, clearBlogCache, TITLE_MAX } from './blog.js'
import { plainText, plainToHtml } from './richText.js'
import { parseBody } from '../pages.js'
import CoverPicker from './CoverPicker.jsx'
import { PostBody } from './Blog.jsx'
import { useS } from './strings.js'
import { useT } from '../i18n.js'
import './community.css'

// The editor is loaded only when a student opens Write.
const RichEditor = lazy(() => import('./RichEditor.jsx'))

const CLASSES = ['6', '7', '8', '9', '10']
const SECTIONS = ['science', 'humanities', 'commerce']
const ascii = (v) => String(v || '').replace(/[\u09E6-\u09EF]/g, (d) => String(d.charCodeAt(0) - 0x09e6))
const normalPhone = (v) => ascii(v).replace(/[\s-]/g, '').replace(/^\+?88/, '')
const go = (h) => { if (window.location.hash !== h) window.location.hash = h }

/* ---------------- Small building blocks ---------------- */

function Off() {
  const { s } = useS()
  return <section className="card cm-off"><Icon name="lock" /><div><b>{s('off')}</b><p className="muted">{s('offSub')}</p></div></section>
}

function Field({ label, hint, error, children, id }) {
  return (
    <div className={`cm-field ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>{label}{hint && <small className="muted"> {hint}</small>}</label>
      {children}
      {error && <small className="cm-err" role="alert"><Icon name="warning" /> {error}</small>}
    </div>
  )
}

function PasswordInput({ id, value, onChange, autoComplete, invalid }) {
  const { s } = useS()
  const [show, setShow] = useState(false)
  return (
    <div className="cm-pw">
      <input id={id} type={show ? 'text' : 'password'} autoComplete={autoComplete} value={value} aria-invalid={invalid || undefined}
        onChange={onChange} autoCapitalize="none" spellCheck="false" />
      <button type="button" className="cm-pw-btn" onClick={() => setShow((v) => !v)} aria-label={show ? s('hidePw') : s('showPw')} title={show ? s('hidePw') : s('showPw')}>
        <Icon name={show ? 'hide' : 'eye'} />
      </button>
    </div>
  )
}

// Big tappable choices (radio buttons underneath, so keyboards and screen readers work).
function Choices({ name, value, options, onChange, className = '' }) {
  return (
    <div className={`cm-choices ${className}`} role="radiogroup">
      {options.map((o) => (
        <label key={o.value} className={`cm-choice ${value === o.value ? 'on' : ''}`}>
          <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
          {o.icon && <Icon name={o.icon} />}
          <span><b>{o.label}</b>{o.sub && <small>{o.sub}</small>}</span>
        </label>
      ))}
    </div>
  )
}

// The card around login and sign-up, with tabs to switch between them.
function AuthCard({ mode, title, sub, children }) {
  const { s } = useS()
  const { pick } = useT()
  return (
    <div className="cm-auth">
      <div className="card cm-auth-card">
        <div className="cm-auth-top">
          <img src="./logo-192.png" alt="" width="56" height="56" />
          <small>{pick(SCHOOL.name)} <Beta label={s('beta')} /></small>
        </div>
        <nav className="cm-auth-tabs" aria-label={s('login')}>
          <a href="#login" className={mode === 'login' ? 'on' : ''} aria-current={mode === 'login' ? 'page' : undefined}>{s('tabLogin')}</a>
          <a href="#signup" className={mode === 'signup' ? 'on' : ''} aria-current={mode === 'signup' ? 'page' : undefined}>{s('tabSignup')}</a>
        </nav>
        <h2>{title}</h2>
        {sub && <p className="muted cm-auth-sub">{sub}</p>}
        {children}
      </div>
    </div>
  )
}

/* ---------------- Login ---------------- */

// A message for the login page after being logged out (e.g. the school removed the account).
const NOTICE_KEY = 'mhs-login-notice'
const readNotice = () => { try { return sessionStorage.getItem(NOTICE_KEY) || '' } catch { return '' } }
function logOutWith(key) {
  try { sessionStorage.setItem(NOTICE_KEY, key) } catch { /* storage blocked */ }
  student.set(null)
  go('#login')
}

export function Login() {
  const { s } = useS()
  const session = useSession()
  const [form, setForm] = useState({ login: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [notice] = useState(readNotice)
  useEffect(() => { try { sessionStorage.removeItem(NOTICE_KEY) } catch { /* storage blocked */ } }, [])
  useEffect(() => { if (session) go('#account') }, [session])
  if (!ENABLED) return <AuthCard mode="login" title={s('welcomeBack')}><Off /></AuthCard>

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setErr('')
    try { await signIn(student, form.login, form.password) } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <AuthCard mode="login" title={s('welcomeBack')} sub={s('loginSub')}>
      <form className="cm-stack" onSubmit={submit}>
        <Field id="li-user" label={s('username')}>
          <div className="cm-at"><span aria-hidden>@</span>
            <input id="li-user" autoComplete="username" autoCapitalize="none" spellCheck="false" required value={form.login}
              onChange={(e) => setForm({ ...form, login: e.target.value.trim().replace(/^@/, '') })} />
          </div>
        </Field>
        <Field id="li-pw" label={s('password')}>
          <PasswordInput id="li-pw" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        {err ? <p className="alert bad" role="alert">{err}</p> : notice && <p className="alert bad" role="status">{s(notice)}</p>}
        <button type="submit" className="cm-primary" disabled={busy || !form.login || !form.password}>{busy ? s('loggingIn') : s('logIn')}</button>
        <details className="cm-help">
          <summary>{s('forgotQ')}</summary>
          <p>{s('forgot')}</p>
        </details>
      </form>
      <p className="cm-switch">{s('noAccount')} <a href="#signup">{s('signupLink')}</a></p>
    </AuthCard>
  )
}

/* ---------------- Sign-up (two steps) ---------------- */

const EMPTY = { name: '', father: '', role: 'student', class: '', section: '', username: '', password: '', email: '', phone: '', agree: false }

function stepOneErrors(f) {
  const e = {}
  if (f.name.trim().length < 2) e.name = 'needName'
  if (f.father.trim().length < 2) e.father = 'needName'
  if (f.role === 'student' && !CLASSES.includes(f.class)) e.class = 'needClass'
  return e
}
function stepTwoErrors(f, nameState) {
  const e = {}
  if (!USERNAME_RE.test(normalUsername(f.username))) e.username = 'badUsername'
  else if (nameState === 'taken') e.username = 'takenName'
  if (f.password.length < 8) e.password = 'shortPw'
  if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = 'badEmail'
  if (f.phone.trim() && !/^01[3-9]\d{8}$/.test(normalPhone(f.phone))) e.phone = 'badPhone'
  if (!f.agree) e.agree = 'needAgree'
  return e
}

// Live "is this username free?" check, half a second after typing stops.
function useUsernameState(username) {
  const name = normalUsername(username)
  const valid = USERNAME_RE.test(name)
  const [result, setResult] = useState({ name: '', state: '' })
  useEffect(() => {
    if (!valid) return
    let cancelled = false
    const timer = setTimeout(() => {
      usernameFree(name).then((free) => !cancelled && setResult({ name, state: free ? 'free' : 'taken' })).catch(() => {})
    }, 500)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [name, valid])
  if (!valid) return ''
  return result.name === name ? result.state : 'checking'
}

export function Signup() {
  const { s, num } = useS()
  const session = useSession()
  const [f, setF] = useState(EMPTY)
  const [step, setStep] = useState(1)
  const [errors, setErrors] = useState({})
  const [contact, setContact] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const top = useRef(null)
  const nameState = useUsernameState(f.username)
  useEffect(() => { if (session && !busy) go('#account') }, [session, busy])
  if (!ENABLED) return <AuthCard mode="signup" title={s('joinTitle')}><Off /></AuthCard>

  const set = (k, v) => { setF((o) => ({ ...o, [k]: v })); if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined })) }
  const senior = f.role === 'student' && (f.class === '9' || f.class === '10')
  const msg = (k) => (k === 'badUsername' ? s('usernameHint') : k === 'takenName' ? s('taken', { u: normalUsername(f.username) }) : k && s(k))

  const next = (e) => {
    e.preventDefault()
    const bad = stepOneErrors(f)
    setErrors(bad)
    if (Object.keys(bad).length) return
    setStep(2)
    top.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }
  const submit = async (e) => {
    e.preventDefault()
    const bad = stepTwoErrors(f, nameState)
    setErrors(bad)
    if (Object.keys(bad).length) return
    setBusy(true); setErr('')
    try {
      await signUp(student, f.username, f.password, {
        name: f.name.trim(), father: f.father.trim(), role: f.role,
        class: f.role === 'student' ? f.class : '', section: senior ? f.section : '',
        email: f.email.trim(), phone: f.phone.trim() ? normalPhone(f.phone) : '',
      })
      go('#account')
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }

  const agree = s('agree').split(/(\{terms\}|\{privacy\})/).map((part, i) => (part === '{terms}' ? <a key={i} href="#terms" target="_blank">{s('terms')}</a>
    : part === '{privacy}' ? <a key={i} href="#privacy" target="_blank">{s('privacy')}</a> : part))

  return (
    <AuthCard mode="signup" title={s('joinTitle')} sub={s('joinSub')}>
      <div ref={top} className="cm-steps" aria-label={s('stepOf', { n: num(step) })}>
        {[1, 2].map((n) => (
          <span key={n} className={`cm-step ${step === n ? 'on' : step > n ? 'done' : ''}`}>
            <i>{step > n ? <Icon name="check" /> : num(n)}</i>{s(n === 1 ? 'step1' : 'step2')}
          </span>
        ))}
      </div>

      {step === 1 ? (
        <form className="cm-stack" onSubmit={next} noValidate>
          <Field id="su-name" label={s('name')} error={msg(errors.name)}>
            <input id="su-name" autoComplete="name" maxLength={60} value={f.name} aria-invalid={!!errors.name || undefined} onChange={(e) => set('name', e.target.value)} />
          </Field>
          <Field id="su-father" label={s('father')} error={msg(errors.father)}>
            <input id="su-father" maxLength={60} value={f.father} aria-invalid={!!errors.father || undefined} onChange={(e) => set('father', e.target.value)} />
          </Field>
          <div className="cm-field">
            <span className="cm-label">{s('role')}</span>
            <Choices name="role" value={f.role} onChange={(v) => set('role', v)} options={[
              { value: 'student', icon: 'students', label: s('roleStudent'), sub: s('roleStudentSub') },
              { value: 'ex', icon: 'school', label: s('roleEx'), sub: s('roleExSub') },
            ]} />
          </div>
          {f.role === 'student' && (
            <div className={`cm-field ${errors.class ? 'has-error' : ''}`}>
              <span className="cm-label">{s('class')}</span>
              <Choices name="class" className="cm-chips" value={f.class} onChange={(v) => { set('class', v); if (v !== '9' && v !== '10') set('section', '') }}
                options={CLASSES.map((c) => ({ value: c, label: s('classN', { c: num(c) }) }))} />
              {errors.class && <small className="cm-err" role="alert"><Icon name="warning" /> {msg(errors.class)}</small>}
            </div>
          )}
          {senior && (
            <div className="cm-field">
              <span className="cm-label">{s('section')} <small className="muted">{s('sectionHint')}</small></span>
              <Choices name="section" className="cm-chips" value={f.section} onChange={(v) => set('section', v)}
                options={SECTIONS.map((x) => ({ value: x, label: s(x) }))} />
            </div>
          )}
          <button type="submit" className="cm-primary">{s('next')} <Icon name="next" /></button>
        </form>
      ) : (
        <form className="cm-stack" onSubmit={submit} noValidate>
          <Field id="su-user" label={s('username')} error={msg(errors.username)}>
            <div className="cm-at"><span aria-hidden>@</span>
              <input id="su-user" autoComplete="username" autoCapitalize="none" spellCheck="false" maxLength={20} value={f.username}
                aria-invalid={!!errors.username || undefined} aria-describedby="su-user-state"
                onChange={(e) => set('username', e.target.value.toLowerCase().replace(/[\s@]/g, ''))} />
            </div>
            {!errors.username && (
              <small id="su-user-state" className={`cm-name-state ${nameState}`} aria-live="polite">
                {nameState === 'checking' ? s('checking')
                  : nameState === 'free' ? <><Icon name="check" /> {s('available', { u: normalUsername(f.username) })}</>
                    : nameState === 'taken' ? <><Icon name="warning" /> {s('taken', { u: normalUsername(f.username) })}</>
                      : s('usernameHint')}
              </small>
            )}
          </Field>
          <Field id="su-pw" label={s('password')} error={msg(errors.password)}>
            <PasswordInput id="su-pw" autoComplete="new-password" value={f.password} invalid={!!errors.password} onChange={(e) => set('password', e.target.value)} />
            <span className={`cm-meter ${f.password.length >= 12 ? 'strong' : f.password.length >= 8 ? 'ok' : f.password ? 'weak' : ''}`} aria-hidden><i /><i /><i /></span>
            {!errors.password && <small className="muted">{s('pwHelp')}</small>}
          </Field>

          {!contact && !errors.email && !errors.phone ? (
            <button type="button" className="cm-linklike" onClick={() => setContact(true)}><Icon name="plus" /> {s('addContact')}</button>
          ) : (
            <fieldset className="cm-contact">
              <legend>{s('addContact')}</legend>
              <Field id="su-phone" label={s('phone')} error={msg(errors.phone)}>
                <input id="su-phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={16} placeholder="01XXXXXXXXX" value={f.phone} onChange={(e) => set('phone', e.target.value)} />
              </Field>
              <Field id="su-email" label={s('email')} error={msg(errors.email)}>
                <input id="su-email" type="email" autoComplete="email" maxLength={99} value={f.email} onChange={(e) => set('email', e.target.value)} />
              </Field>
              <p className="muted small cm-private"><Icon name="lock" /> {s('privateHint')}</p>
            </fieldset>
          )}

          <label className={`cm-check ${errors.agree ? 'has-error' : ''}`}>
            <input type="checkbox" checked={f.agree} onChange={(e) => set('agree', e.target.checked)} /> <span>{agree}</span>
          </label>
          {errors.agree && <small className="cm-err" role="alert"><Icon name="warning" /> {msg(errors.agree)}</small>}
          {err && <p className="alert bad" role="alert">{err}</p>}
          <div className="cm-two">
            <button type="button" className="secondary" onClick={() => { setStep(1); setErrors({}) }}><Icon name="back" /> {s('back')}</button>
            <button type="submit" className="cm-primary" disabled={busy}>{busy ? s('creating') : s('createAccount')}</button>
          </div>
        </form>
      )}
      <p className="cm-switch">{s('haveAccount')} <a href="#login">{s('loginLink')}</a></p>
    </AuthCard>
  )
}

/* ---------------- Student area ---------------- */

// The student's posts: waiting/sent back (Firebase) and published (blog), newest first.
function usePosts(uid, refresh) {
  const published = usePublished().posts
  const [pending, setPending] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    if (!uid) return
    let cancelled = false
    myPending(student, uid).then((p) => !cancelled && setPending(p)).catch((e) => !cancelled && setErr(e.message))
    return () => { cancelled = true }
  }, [uid, refresh])
  const all = useMemo(() => (pending && published ? [
    ...pending.map((p) => ({ ...p, st: p.status === 'rejected' ? 'rejected' : 'pending' })),
    ...published.filter((p) => p.authorUid === uid).map((p) => ({ ...p, st: 'published' })),
  ].sort((a, b) => (b.publishedAt || b.updatedAt || b.createdAt || 0) - (a.publishedAt || a.updatedAt || a.createdAt || 0)) : null), [pending, published, uid])
  return { posts: all, error: err, setPending }
}

const STATUS = { published: 'statusPublished', pending: 'statusPending', rejected: 'statusRejected' }

function PostList({ posts, onDelete, limit }) {
  const { s, date } = useS()
  const shown = limit ? posts.slice(0, limit) : posts
  return (
    <ul className="cm-posts">
      {shown.map((p) => (
        <li key={`${p.st}-${p.id}`} className={`cm-post ${p.st}`}>
          {p.cover ? <img className="cm-post-thumb" src={`./${p.cover}`} alt="" loading="lazy" /> : <span className="cm-post-thumb empty" aria-hidden><Icon name="file" /></span>}
          <div className="cm-post-main">
            <span className={`cm-badge ${p.st}`}>{s(STATUS[p.st])}</span>
            <b>{p.title}</b>
            <small className="muted">{date(p.publishedAt || p.updatedAt || p.createdAt)}</small>
            {p.note && <p className="cm-note"><Icon name="help" /> <span><b>{s('note')}:</b> {p.note}</span></p>}
          </div>
          <div className="cm-row">
            {p.st === 'published' ? <a className="cm-linkbtn" href={`#blog/${p.id}`}><Icon name="eye" /> {s('view')}</a> : (
              <>
                <a className="cm-linkbtn" href={`#account/write/${p.id}`}><Icon name="edit" /> {s('edit')}</a>
                {onDelete && <button className="cm-icon-btn danger" onClick={() => onDelete(p)} aria-label={s('delete')} title={s('delete')}><Icon name="trash" /></button>}
              </>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}

function Tracker({ profile }) {
  const { s, num } = useS()
  const steps = [['trackCreated', 'done'], ['trackCheck', 'now'], ['trackWrite', '']]
  const body = s('mailBody', { u: profile.username, n: profile.name, f: profile.father,
    c: profile.role === 'ex' ? 'Ex-student' : `${profile.class}${profile.section ? ` (${profile.section})` : ''}` })
  const href = `mailto:${SCHOOL.email}?subject=${encodeURIComponent(s('mailSubject'))}&body=${encodeURIComponent(body)}`
  return (
    <section className="card cm-track">
      <ol className="cm-track-steps">
        {steps.map(([k, st], i) => (
          <li key={k} className={st}><i>{st === 'done' ? <Icon name="check" /> : st === 'now' ? <Icon name="waiting" /> : num(i + 1)}</i><span>{s(k)}</span></li>
        ))}
      </ol>
      <h3>{s('pendingTitle')}</h3>
      <p>{s('pendingText')}</p>
      {SCHOOL.email && (
        <div className="cm-mail">
          <a className="btn btn-green" href={href}><Icon name="email" /> {s('sendEmail')}</a>
          <span className="muted cm-mail-addr">{SCHOOL.email}</span>
        </div>
      )}
    </section>
  )
}

function Overview({ profile, posts }) {
  const { s, num } = useS()
  const count = (st) => (posts || []).filter((p) => p.st === st).length
  if (!profile.verified) return <Tracker profile={profile} />
  return (
    <>
      <section className="cm-cta">
        <div>
          <h3>{s('ctaTitle')}</h3>
          <p>{s('ctaText')}</p>
        </div>
        <a className="btn btn-green" href="#account/write"><Icon name="edit" /> {s('writePost')}</a>
        <img className="cm-cta-art" src="./blog/presets/ideas.svg" alt="" />
      </section>
      <div className="cm-stats">
        {[['published', 'statPublished', 'check'], ['pending', 'statWaiting', 'waiting'], ['rejected', 'statBack', 'help']].map(([st, k, icon]) => (
          <a key={st} className={`card cm-stat ${st}`} href="#account/posts">
            <span className="cm-stat-ic"><Icon name={icon} /></span><span><b>{posts ? num(count(st)) : '–'}</b><small>{s(k)}</small></span>
          </a>
        ))}
      </div>
      <section className="card">
        <div className="cm-sec-head"><h3>{s('recent')}</h3>{posts?.length > 3 && <a href="#account/posts">{s('seeAll')} <Icon name="next" /></a>}</div>
        {!posts ? <p className="muted">{s('loading')}</p> : !posts.length ? <p className="muted">{s('noPosts')}</p> : <PostList posts={posts} limit={3} />}
      </section>
    </>
  )
}

function Posts({ profile, posts, onDelete }) {
  const { s, num } = useS()
  const [filter, setFilter] = useState('all')
  if (!posts) return <section className="card"><p className="muted">{s('loading')}</p></section>
  const shown = posts.filter((p) => filter === 'all' || p.st === filter)
  return (
    <section className="card">
      <div className="cm-filter" role="tablist">
        {[['all', 'filterAll'], ['published', 'statPublished'], ['pending', 'statWaiting'], ['rejected', 'statBack']].map(([f, k]) => {
          const n = f === 'all' ? posts.length : posts.filter((p) => p.st === f).length
          return <button key={f} role="tab" aria-selected={filter === f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{s(k)} <small>{num(n)}</small></button>
        })}
      </div>
      {!shown.length ? (
        <div className="cm-empty">
          <Icon name="edit" />
          <p className="muted">{s('noPosts')}</p>
          {profile.verified && <a className="btn btn-green" href="#account/write">{s('emptyPostsCta')}</a>}
        </div>
      ) : <PostList posts={shown} onDelete={onDelete} />}
    </section>
  )
}

function Write({ session, profile, posts, editId, onSaved }) {
  const { s } = useS()
  if (!profile.verified) return <section className="card cm-empty"><Icon name="lock" /><p>{s('waitingWrite')}</p></section>
  if (editId && !posts) return <section className="card"><p className="muted">{s('loading')}</p></section>
  const existing = editId ? posts.find((p) => p.id === editId && p.st !== 'published') : null
  if (editId && !existing) return <section className="card"><p className="muted">{s('notFound')}</p></section>
  // The form starts once the post to edit is known, so its text fills the editor.
  return <WriteForm session={session} existing={existing} onSaved={onSaved} />
}

function WriteForm({ session, existing, onSaved }) {
  const { s, num } = useS()
  const [title, setTitle] = useState(existing?.title || '')
  const [body, setBody] = useState(() => plainToHtml(existing?.body || '', parseBody))
  const [cover, setCover] = useState(existing?.cover || '')
  const [tab, setTab] = useState('write')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    const bad = checkPost(title, body)
    if (bad) { setErr(s(bad)); return }
    setBusy(true); setErr('')
    try {
      await savePending(student, session.uid, existing?.id || newPostId(), { title, body, cover }, existing)
      onSaved(s('sent'))
    } catch (x) { setErr(x.message); setBusy(false) }
  }
  return (
    <form className="card cm-write" onSubmit={submit}>
      {existing?.note && <p className="cm-note"><Icon name="help" /> <span><b>{s('note')}:</b> {existing.note}</span></p>}
      <input className="cm-title-input" placeholder={s('postTitle')} aria-label={s('postTitle')} maxLength={TITLE_MAX} value={title} onChange={(e) => setTitle(e.target.value)} />
      <div className="cm-filter" role="tablist">
        {[['write', 'write', 'edit'], ['preview', 'preview', 'eye']].map(([k, label, icon]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><Icon name={icon} /> {s(label)}</button>
        ))}
      </div>
      {tab === 'write' ? (
        <Suspense fallback={<div className="re-box"><div className="re-content" aria-busy="true" /></div>}>
          <RichEditor value={body} onChange={setBody} label={s('postBody')} />
        </Suspense>
      ) : (
        <div className="cm-preview cm-text">
          {cover && <img className="cm-cover" src={`./${cover}`} alt="" />}
          <h2>{title || <span className="muted">{s('postTitle')}</span>}</h2>
          {plainText(body).trim() ? <PostBody text={body} /> : <p className="muted">{s('postBody')}</p>}
        </div>
      )}
      <CoverPicker value={cover} onChange={setCover} />
      <div className="cm-write-foot">
        <small className="muted">{s('postHint')}</small>
        <small className="muted cm-count">{s('chars', { n: num(plainText(body).trim().length) })}</small>
      </div>
      {err && <p className="alert bad" role="alert">{err}</p>}
      <div className="cm-two">
        <a className="cm-linkbtn" href={existing ? '#account/posts' : '#account'}>{s('cancel')}</a>
        <button type="submit" className="cm-primary" disabled={busy}><Icon name="upload" /> {busy ? s('sending') : existing ? s('save') : s('submit')}</button>
      </div>
    </form>
  )
}

function Settings({ profile }) {
  const { s, num } = useS()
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
  const rows = [
    [s('name'), profile.name], [s('father'), profile.father],
    [s('class'), profile.role === 'ex' ? s('exStudent') : s('classN', { c: num(profile.class) })],
    ...(profile.section ? [[s('section'), s(profile.section)]] : []),
    [s('username'), `@${profile.username}`], [s('phone'), profile.phone || s('noneGiven')], [s('email'), profile.email || s('noneGiven')],
  ]
  return (
    <>
      <section className="card">
        <h3>{s('myDetails')}</h3>
        <dl className="cm-details">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <p className="muted small cm-private"><Icon name="lock" /> {s('privateHint')} {s('detailsNote')}</p>
      </section>
      <form className="card cm-stack" onSubmit={change}>
        <h3>{s('changePw')}</h3>
        <Field id="st-pw" label={s('newPw')}>
          <PasswordInput id="st-pw" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          <small className="muted">{s('pwHelp')}</small>
        </Field>
        {msg && <p className={`alert ${msg.bad ? 'bad' : 'ok'}`} role="status">{msg.text}</p>}
        <div className="cm-row"><button type="submit" disabled={busy || !pw}>{s('changePw')}</button></div>
      </form>
      <section className="card cm-danger">
        <div><h3>{s('deleteAccount')}</h3><p className="muted small">{s('deleteText')}</p></div>
        <button className="secondary danger" disabled={busy} onClick={del}><Icon name="trash" /> {s('deleteAccount')}</button>
      </section>
    </>
  )
}

export function Account({ sub = '' }) {
  const { s, num } = useS()
  const session = useSession()
  const { status, profile, error, reload } = useProfile(session)
  const [refresh, setRefresh] = useState(0)
  const [flash, setFlash] = useState('')
  const { posts, error: postsError, setPending } = usePosts(session?.uid, refresh)
  useEffect(() => { if (ENABLED && !session) go('#login') }, [session])
  // The login works but the profile is gone (the school removed the account): log out, don't keep the login.
  useEffect(() => { if (session && status === 'ready' && !profile) logOutWith('missingProfile') }, [session, status, profile])
  const [page, editId] = sub.split('/')
  const tab = ['posts', 'write', 'settings'].includes(page) ? page : 'overview'

  if (!ENABLED) return <AuthCard mode="login" title={s('myAccount')}><Off /></AuthCard>
  if (!session) return null
  if (status === 'loading') return <section className="card cm-narrow" aria-busy="true"><div className="skeleton h" /><div className="skeleton" /></section>
  const logout = <button className="secondary cm-logout" onClick={() => student.set(null)}><Icon name="signout" /> <span>{s('logout')}</span></button>
  if (status === 'ready' && !profile) return null // logging out (see above)
  if (status === 'error' || !profile) {
    return (
      <div className="info-page cm-narrow">
        <section className="card"><p className="alert bad">{error || s('missingProfile')}</p>
          <div className="cm-row">{status === 'error' && <button onClick={reload}>{s('retry')}</button>}{logout}</div></section>
      </div>
    )
  }
  const onDelete = async (p) => {
    if (!window.confirm(`${s('delete')}: “${p.title}”?`)) return
    try { await deletePending(student, session.uid, p.id); setPending((list) => list.filter((x) => x.id !== p.id)) } catch (e) { setFlash(e.message) }
  }
  const saved = (m) => { setFlash(m); setRefresh((n) => n + 1); go('#account/posts') }
  const tabs = [['overview', 'tabOverview', 'dashboard', '#account'], ['posts', 'tabPosts', 'file', '#account/posts'],
    ...(profile.verified ? [['write', 'tabWrite', 'edit', '#account/write']] : []), ['settings', 'tabSettings', 'settings', '#account/settings']]

  return (
    <div className="cm-dash">
      <aside className="cm-side">
      <section className="cm-me">
        <span className="cm-avatar" aria-hidden>{profile.name.charAt(0)}</span>
        <div className="cm-me-text">
          <h2>{s('hello', { n: profile.name.split(' ')[0] })} <Beta label={s('beta')} /></h2>
          <p>
            <span>@{profile.username}</span>
            <span>{profile.role === 'ex' ? s('exStudent') : s('classN', { c: num(profile.class) })}{profile.section ? ` · ${s(profile.section)}` : ''}</span>
            <span className={`cm-pill ${profile.verified ? 'ok' : 'wait'}`}><Icon name={profile.verified ? 'check' : 'waiting'} /> {s(profile.verified ? 'verifiedBadge' : 'waitingBadge')}</span>
          </p>
        </div>
        {logout}
      </section>
      <nav className="cm-area-tabs" aria-label={s('myAccount')}>
        {tabs.map(([id, k, icon, href]) => (
          <a key={id} href={href} className={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => setFlash('')}><Icon name={icon} /> <span>{s(k)}</span></a>
        ))}
      </nav>
      </aside>
      <div className="cm-main">
      {flash && <p className="alert ok" role="status"><Icon name="check" /> {flash}</p>}
      {postsError && <p className="alert bad">{postsError}</p>}
      {tab === 'overview' && <Overview profile={profile} posts={posts} />}
      {tab === 'posts' && <Posts profile={profile} posts={posts} onDelete={onDelete} />}
      {tab === 'write' && <Write key={editId || 'new'} session={session} profile={profile} posts={posts} editId={editId} onSaved={saved} />}
      {tab === 'settings' && <Settings profile={profile} />}
      </div>
    </div>
  )
}
