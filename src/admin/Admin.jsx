import { useCallback, useEffect, useMemo, useState } from 'react'
import Icon from '../Icon.jsx'
import { SCHOOL, RESULTS, GITHUB } from '../config.js'
import { formatPhone } from '../i18n.js'
import PeopleView from './PeopleView.jsx'
import SettingsView from './SettingsView.jsx'
import Layout from './Layout.jsx'
import Dashboard from './Dashboard.jsx'
import { AdminLang, makeAdminT, initialAdminLang, ADMIN_LANG_KEY } from './adminI18n.js'
import NoticesEditor from './NoticesEditor.jsx'
import PagesEditor from './PagesEditor.jsx'
import GalleryEditor from './GalleryEditor.jsx'
import StudentsView from './StudentsView.jsx'
import BlogAdmin from './BlogAdmin.jsx'
import ReportsView from './ReportsView.jsx'
import ResultEditor from './ResultEditor.jsx'
import ResultsManager from './ResultsManager.jsx'
import { getToken, setToken, clearToken, verifyAccess, tokenUrl, GitHubError } from './github.js'

const en = (v) => (v && typeof v === 'object' ? v.en : v)

/* ---------------- Sign in ---------------- */

function SignIn({ onSignedIn }) {
  const [token, setTok] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    setToken(token.trim())
    try {
      onSignedIn(await verifyAccess())
    } catch (err) {
      clearToken()
      setError(err.status === 401 ? 'This token is not valid or has expired.'
        : err.status === 404 ? `This token has no access to ${GITHUB.owner}/${GITHUB.repo}.`
          : err.message)
    } finally { setBusy(false) }
  }

  return (
    <main className="a-center">
      <form className="card a-signin" onSubmit={submit}>
        <img src="../logo-192.png" alt="" width="72" height="72" className="a-signin-logo" />
        <h2>Admin sign in</h2>
        <p className="muted">{en(SCHOOL.name)} — results management</p>
        <label htmlFor="tok">GitHub access token</label>
        <input id="tok" type="password" autoComplete="off" value={token}
          onChange={(e) => setTok(e.target.value)} placeholder="github_pat_…" required />
        {error && <p className="alert bad">{error}</p>}
        <button type="submit" disabled={busy || !token.trim()}>{busy ? 'Checking…' : 'Sign in'}</button>
        <details className="a-help">
          <summary>How do I get a token?</summary>
          <ol>
            <li>Sign in to GitHub as <b>{GITHUB.owner}</b> and open <a href={tokenUrl} target="_blank" rel="noreferrer">New fine-grained token</a>.</li>
            <li>Repository access: <b>Only select repositories</b> → <code>{GITHUB.repo}</code>.</li>
            <li>Permissions → Repository → <b>Contents: Read and write</b>.</li>
            <li>Set a short expiry, generate, and paste it here.</li>
          </ol>
          <p className="muted small">The token stays in this browser tab only and is removed when you sign out or close the tab. Never share it.</p>
        </details>
        {SCHOOL.contact && (
          <p className="muted small">Need access? Contact <a className="tel" href={`tel:${SCHOOL.contact}`}>{formatPhone(SCHOOL.contact)}</a></p>
        )}
      </form>
    </main>
  )
}

/* ---------------- Shell ---------------- */

// Pages: #dashboard, #results (list; #results/edit/<id> opens a result's details), #result/<id>
// (one result's editor), #people, #notices, #pages, #gallery, #students, #blog, #settings. Old links like #exam open #result/exam.
const TABS = ['dashboard', 'reports', 'results', 'people', 'notices', 'pages', 'gallery', 'students', 'blog', 'settings']
function tabFromHash() {
  const h = decodeURIComponent(window.location.hash.replace(/^#/, ''))
  if (h.startsWith('results/')) return 'results'
  if (h.startsWith('reports/')) return 'reports'
  if (h.startsWith('result/') && RESULTS.some((r) => `result/${r.id}` === h)) return h
  if (RESULTS.some((r) => r.id === h)) return `result/${h}`
  return TABS.includes(h) ? h : TABS[0]
}

export default function Admin() {
  const [login, setLogin] = useState(null)
  const [checking, setChecking] = useState(!!getToken())
  const [checkError, setCheckError] = useState('') // network problem while checking a saved token
  // Only a rejected token signs you out. A failed request (offline, or the page reloading
  // mid-check, which cancels it) keeps the token so a reload never signs you out.
  const runCheck = useCallback(() => {
    verifyAccess()
      .then(setLogin)
      .catch((e) => {
        if (e instanceof GitHubError && [401, 403, 404].includes(e.status)) clearToken()
        else setCheckError(e.message ? `${e.message}.` : '')
      })
      .finally(() => setChecking(false))
  }, [])
  const checkAccess = () => { setChecking(true); setCheckError(''); runCheck() }
  const [lang, setLangState] = useState(initialAdminLang)
  const i18n = useMemo(() => makeAdminT(lang), [lang])
  const setLang = (code) => {
    setLangState(code)
    try { localStorage.setItem(ADMIN_LANG_KEY, code) } catch { /* storage blocked */ }
  }
  // The open page lives in the address (#exam, #people…) so a reload stays on it.
  const [tab, setTabState] = useState(tabFromHash)
  const [, setVersion] = useState(0)
  const bump = useCallback(() => setVersion((v) => v + 1), [])
  const setTab = (id) => {
    setTabState(id)
    if (window.location.hash !== `#${id}`) {
      window.history.replaceState(null, '', `#${id}`)
      // replaceState fires no hashchange: tell pages with their own sub-pages (Reports → Report data).
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    }
    window.scrollTo({ top: 0 })
  }
  useEffect(() => {
    const onHash = () => setTabState(tabFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    if (getToken()) runCheck() // `checking` already starts true when a token is saved
  }, [runCheck])

  const signOut = () => { clearToken(); setLogin(null); setCheckError('') }

  if (checking || !login) {
    return (
      <AdminLang.Provider value={i18n}>
        <div className="app admin ad-auth">
          {checking ? <main className="a-center"><p className="muted">Checking access…</p></main>
            : checkError ? (
              <main className="a-center">
                <div className="card a-signin">
                  <h2>Could not reach GitHub</h2>
                  <p className="muted">{checkError} You are still signed in. Check the internet connection and try again.</p>
                  <button onClick={checkAccess}><Icon name="refresh" /> Try again</button>
                  <button className="secondary" onClick={signOut}>Sign out</button>
                </div>
              </main>
            ) : <SignIn onSignedIn={setLogin} />}
        </div>
      </AdminLang.Provider>
    )
  }

  return (
    <AdminLang.Provider value={i18n}>
      <Layout tab={tab} onTab={setTab} login={login} onSignOut={signOut} lang={lang} setLang={setLang}>
        {tab === 'dashboard' ? <Dashboard login={login} onTab={setTab} />
          : tab === 'settings' ? <SettingsView />
            : tab === 'notices' ? <NoticesEditor />
            : tab === 'pages' ? <PagesEditor />
            : tab === 'gallery' ? <GalleryEditor />
            : tab === 'students' ? <StudentsView />
            : tab === 'blog' ? <BlogAdmin />
            : tab === 'reports' ? <ReportsView />
              : tab === 'people' ? <PeopleView />
                : tab === 'results' ? <ResultsManager onChange={bump} />
                  : <ResultEditor key={tab} config={RESULTS.find((r) => `result/${r.id}` === tab)} />}
      </Layout>
    </AdminLang.Provider>
  )
}
