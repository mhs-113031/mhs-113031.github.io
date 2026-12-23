import { useEffect, useMemo, useRef, useState } from 'react'
import { SCHOOL, RESULTS, PEOPLE } from './config.js'
import ResultPage from './ResultPage.jsx'
import People from './People.jsx'
import { useResults } from './useResults.js'
import { useNotices, formatNoticeDate } from './useNotices.js'
import { LANGS, LangContext, initialLang, makeT, useT, formatPhone } from './i18n.js'

const YEAR = new Date().getFullYear()

const FbIcon = () => (
  <svg className="fb-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.23 2.68.23v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07z"/></svg>
)

// Routes: #home, #admission, #admission/1003, #admission/6/12 (class/roll)
function parseHash() {
  const [tab = '', ...rest] = decodeURIComponent(window.location.hash.replace(/^#\/?/, '')).split('/')
  const valid = RESULTS.some((r) => r.id === tab)
  if (tab === 'contact' || PEOPLE.some((p) => p.id === tab)) return { tab, roll: '' }
  return { tab: valid ? tab : 'home', roll: valid ? rest.join('/') : '' }
}

function ResultTile({ r }) {
  const { t, pick, locale } = useT()
  const { status } = useResults(r.id, r.publishAt)
  const date = r.publishAt && new Date(r.publishAt).toLocaleString(locale, {
    timeZone: 'Asia/Dhaka', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true,
  })
  const pill =
    status === 'ready' ? <span className="pill live">● {t('published')}</span>
      : status === 'loading' ? <span className="pill">…</span>
        : <span className="pill soon">{date ? t('comingOn', { date }) : t('comingSoon')}</span>
  return (
    <a className="tile" href={`#${r.id}`}>
      <div className="tile-top">
        <span className="tile-icon" aria-hidden>{r.icon}</span>
        {pill}
      </div>
      <h3>{pick(r.label)}</h3>
      <p className="muted">{pick(r.description)}</p>
      <span className="tile-cta">{status === 'ready' ? t('checkNow') : t('viewDetails')}</span>
    </a>
  )
}

function Contact() {
  const { t, pick, num } = useT()
  return (
    <section className="card contact-page">
      <img className="contact-logo" src="./logo-192.png" alt="" width="88" height="88" />
      <h2>{t('contactTitle')}</h2>
      <p className="muted">{pick(SCHOOL.name)}</p>
      <div className="contact-list">
        {SCHOOL.contact && (
          <a className="contact-item" href={`tel:${SCHOOL.contact}`}>
            <span className="contact-icon" aria-hidden>📞</span>
            <span><small>{t('adminContact')}</small><b>{num(formatPhone(SCHOOL.contact))}</b></span>
          </a>
        )}
        {SCHOOL.facebook && (
          <a className="contact-item" href={SCHOOL.facebook} target="_blank" rel="noopener noreferrer">
            <span className="contact-icon fb" aria-hidden><FbIcon /></span>
            <span><small>{t('facebook')}</small><b>facebook.com/{SCHOOL.facebook.replace(/^https?:\/\/(www\.)?facebook\.com\//, '').replace(/\/$/, '')}</b></span>
          </a>
        )}
        {SCHOOL.address && (
          <div className="contact-item">
            <span className="contact-icon" aria-hidden>📍</span>
            <span><small>{t('address')}</small><b>{pick(SCHOOL.address)}</b></span>
          </div>
        )}
        {SCHOOL.eiin && (
          <div className="contact-item">
            <span className="contact-icon" aria-hidden>🏫</span>
            <span><small>EIIN</small><b>{num(SCHOOL.eiin)}</b></span>
          </div>
        )}
      </div>
      <p className="muted small">{t('footerNote')}</p>
    </section>
  )
}

function Home() {
  const { t, pick, lang } = useT()
  const notices = useNotices()
  return (
    <>
      <section className="hero">
        <img className="hero-logo" src="./logo-192.png" alt={pick(SCHOOL.name)} width="96" height="96" />
        <div>
          <h2>{t('portalTitle')}</h2>
          <p>{t('portalIntro', { school: pick(SCHOOL.name) })}</p>
        </div>
      </section>
      <div className="tiles">
        {RESULTS.map((r) => <ResultTile key={r.id} r={r} />)}
      </div>
      {notices?.length > 0 && (
        <section className="card">
          <h3>📢 {t('notices')}</h3>
          <ul className="notices">
            {notices.map((n, i) => (
              <li key={i}><span className="date">{formatNoticeDate(n.date, lang)}</span><span>{pick(n.text)}</span></li>
            ))}
          </ul>
          {SCHOOL.facebook && (
            <a className="fb-link" href={SCHOOL.facebook} target="_blank" rel="noopener noreferrer">
              <FbIcon /> {t('followFb')} →
            </a>
          )}
        </section>
      )}
      <section className="card help">
        <h3>{t('howTo')}</h3>
        <ol>
          <li>{t('howTo1')}</li>
          {/* howTo2 contains <b> from our own strings table only */}
          <li dangerouslySetInnerHTML={{ __html: t('howTo2') }} />
          <li>{t('howTo3')}</li>
        </ol>
      </section>
    </>
  )
}

// "People ▾" in the menu bar. The bar scrolls sideways on phones, so the list is
// placed with position: fixed under the button instead of inside the bar.
function NavDropdown({ label, items, current }) {
  const [pos, setPos] = useState(null)
  const btnRef = useRef(null)
  const menuRef = useRef(null)
  const open = pos !== null
  const close = () => setPos(null)
  const toggle = () => {
    if (open) return close()
    const r = btnRef.current.getBoundingClientRect()
    setPos({ top: r.bottom + 6, left: Math.max(8, Math.min(r.left, window.innerWidth - 228)) })
  }
  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape') close() }
    const onDown = (e) => {
      if (!btnRef.current?.contains(e.target) && !menuRef.current?.contains(e.target)) close()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    window.addEventListener('scroll', close, { passive: true })
    window.addEventListener('resize', close)
    window.addEventListener('hashchange', close)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
      window.removeEventListener('scroll', close)
      window.removeEventListener('resize', close)
      window.removeEventListener('hashchange', close)
    }
  }, [open])
  const active = items.some((i) => i.id === current)
  return (
    <>
      <button type="button" ref={btnRef} className={`nav-drop ${active ? 'active' : ''}`}
        aria-haspopup="true" aria-expanded={open} onClick={toggle}>
        {label} <span className="caret" aria-hidden>▾</span>
      </button>
      {open && (
        <div className="nav-menu" ref={menuRef} style={{ top: pos.top, left: pos.left }}>
          {items.map((i) => (
            <a key={i.id} href={i.href} className={current === i.id ? 'active' : ''} onClick={close}>
              <span aria-hidden>{i.icon}</span> {i.label}
            </a>
          ))}
        </div>
      )}
    </>
  )
}

function LangSwitch({ lang, setLang }) {
  return (
    <div className="lang-switch no-print" role="group" aria-label="Language / ভাষা">
      {Object.entries(LANGS).map(([code, label]) => (
        <button key={code} type="button" lang={code} aria-pressed={lang === code}
          className={lang === code ? 'on' : ''} onClick={() => setLang(code)}>
          {label}
        </button>
      ))}
    </div>
  )
}

// True once the menu bar has scrolled up behind the sticky header.
function useNavHidden(headerRef, navRef) {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    let frame = 0
    const check = () => {
      frame = 0
      const h = headerRef.current?.getBoundingClientRect().bottom ?? 0
      const n = navRef.current?.getBoundingClientRect().bottom ?? 0
      setHidden(n <= h + 1)
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(check) }
    check()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [headerRef, navRef])
  return hidden
}

export default function App() {
  const [route, setRoute] = useState(parseHash)
  const headerRef = useRef(null)
  const navRef = useRef(null)
  const navHidden = useNavHidden(headerRef, navRef)
  const [menuOpen, setMenuOpen] = useState(false)
  const showMenu = menuOpen && navHidden
  const [lang, setLangState] = useState(initialLang)
  const i18n = useMemo(() => makeT(lang), [lang])
  const { t, pick } = i18n

  const setLang = (code) => {
    setLangState(code)
    try { localStorage.setItem('lang', code) } catch { /* storage blocked */ }
  }

  useEffect(() => {
    const onHash = () => setRoute(parseHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const active = RESULTS.find((r) => r.id === route.tab)

  useEffect(() => {
    if (!showMenu) return
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false) }
    const onClick = (e) => { if (!headerRef.current?.contains(e.target)) setMenuOpen(false) }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onClick)
    }
  }, [showMenu])

  const links = [
    { href: '#home', id: 'home', label: t('home') },
    ...RESULTS.map((r) => ({ href: `#${r.id}`, id: r.id, label: pick(r.label), short: r.navLabel && pick(r.navLabel) })),
    { href: '#contact', id: 'contact', label: t('contact') },
  ]
  const people = PEOPLE.map((p) => ({ ...p, href: `#${p.id}`, label: t(p.id) }))
  const peoplePage = PEOPLE.some((p) => p.id === route.tab)

  useEffect(() => {
    document.documentElement.lang = lang
    document.title = active ? `${pick(active.label)} — ${pick(SCHOOL.name)}`
      : route.tab === 'contact' || peoplePage ? `${t(route.tab)} — ${pick(SCHOOL.name)}` : pick(SCHOOL.name)
  }, [lang, active, pick, route.tab, t, peoplePage])

  const setRoll = (input) => {
    // Bangla digits -> ASCII so shared links stay readable.
    const roll = String(input ?? '').trim().replace(/[\u09E6-\u09EF]/g, (d) => String(d.charCodeAt(0) - 0x09e6))
    // "6/12" (class/roll) stays as two readable path segments.
    const h = roll ? `#${route.tab}/${roll.split('/').map(encodeURIComponent).join('/')}` : `#${route.tab}`
    if (window.location.hash !== h) window.location.hash = h
  }

  return (
    <LangContext.Provider value={i18n}>
      <div className="app">
        <header className="site-header sticky" ref={headerRef}>
          <div className="header-inner">
            <a className="brand" href="#home">
              <img className="logo" src="./logo-192.png" alt="" width="56" height="56" />
              <div>
                <h1>{pick(SCHOOL.name)}</h1>
                <p>{pick(SCHOOL.tagline)}</p>
              </div>
            </a>
            <div className="header-tools">
              <LangSwitch lang={lang} setLang={setLang} />
              <button type="button" className={`burger no-print ${navHidden ? 'show' : ''}`}
                aria-label={t('menu')} aria-expanded={showMenu} aria-controls="burger-menu"
                tabIndex={navHidden ? 0 : -1} onClick={() => setMenuOpen((o) => !o)}>
                <span /><span /><span />
              </button>
              {showMenu && (
                <div id="burger-menu" className="burger-menu no-print">
                  {links.map((l) => (
                    <a key={l.id} href={l.href} className={route.tab === l.id ? 'active' : ''}
                      onClick={() => setMenuOpen(false)}>{l.label}</a>
                  ))}
                  <div className="burger-group">{t('people')}</div>
                  {people.map((l) => (
                    <a key={l.id} href={l.href} className={`sub ${route.tab === l.id ? 'active' : ''}`}
                      onClick={() => setMenuOpen(false)}><span aria-hidden>{l.icon}</span> {l.label}</a>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>
        <nav className="main-nav no-print" aria-label="Main" ref={navRef}>
          <div className="nav-inner">
            {links.map((l) => (
              <a key={l.id} href={l.href} className={route.tab === l.id ? 'active' : ''}>
                {l.short ? <><span className="nav-long">{l.label}</span><span className="nav-short">{l.short}</span></> : l.label}
              </a>
            ))}
            <NavDropdown label={t('people')} items={people} current={route.tab} />
          </div>
        </nav>

        <main>
          {active
            ? <ResultPage key={active.id} config={active} roll={route.roll} onRoll={setRoll} />
            : route.tab === 'contact' ? <Contact />
              : peoplePage ? <People page={route.tab} /> : <Home />}
        </main>

        <footer className="site-footer">
          <div className="footer-inner">
            <p className="footer-copy">
              <img src="./logo-192.png" alt="" width="28" height="28" />
              <span>© {i18n.num(YEAR)} <b>{pick(SCHOOL.name)}</b> · {t('allRights')}</span>
            </p>
            <div className="footer-links">
              <a href="#contact">{t('contact')}</a>
              {SCHOOL.facebook && (
                <a href={SCHOOL.facebook} target="_blank" rel="noopener noreferrer" aria-label={t('facebook')}>
                  <FbIcon /> Facebook
                </a>
              )}
            </div>
          </div>
        </footer>
      </div>
    </LangContext.Provider>
  )
}
