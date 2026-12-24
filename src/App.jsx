import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { SCHOOL, RESULTS, PEOPLE } from './config.js'
import { trackView, trackLookup } from './pageStats.js'
import ResultPage from './ResultPage.jsx'
import ResultsIndex from './ResultsIndex.jsx'
import People from './People.jsx'
import Home from './Home.jsx'
import Contact from './Contact.jsx'
import { About, Terms, Privacy } from './InfoPages.jsx'
import { useNotices, formatNoticeDate } from './useNotices.js'
import { LANGS, LangContext, initialLang, makeT } from './i18n.js'
import Icon from './Icon.jsx'
import Visitors from './Visitors.jsx'
import Beta from './Beta.jsx'
import { useSession } from './community/session.js'

// Loaded only when opened, so result pages stay as small and fast as before.
const Gallery = lazy(() => import('./Gallery.jsx'))
const Blog = lazy(() => import('./community/Blog.jsx'))
const Login = lazy(() => import('./community/Account.jsx').then((m) => ({ default: m.Login })))
const Signup = lazy(() => import('./community/Account.jsx').then((m) => ({ default: m.Signup })))
const Account = lazy(() => import('./community/Account.jsx').then((m) => ({ default: m.Account })))
const Loading = () => <section className="card" aria-busy="true"><div className="skeleton h" /><div className="skeleton" /></section>

const YEAR = new Date().getFullYear()

const FbIcon = () => (
  <svg className="fb-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.23 2.68.23v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07z"/></svg>
)

// Plain pages (no roll in the address)
const PAGES = ['contact', 'about', 'terms', 'privacy', 'login', 'signup']
// Pages with a sub-page in the address: #gallery/<album>, #blog/<post>, #account/write
const SUBPAGES = ['gallery', 'blog', 'account']

// Routes: #home, #about, #terms, #privacy, #contact, #results (all results, by year), #admission, #admission/1003, #admission/6/12 (class/roll)
function parseHash() {
  const [tab = '', ...rest] = decodeURIComponent(window.location.hash.replace(/^#\/?/, '')).split('/')
  const valid = RESULTS.some((r) => r.id === tab)
  if (PAGES.includes(tab) || tab === 'results' || PEOPLE.some((p) => p.id === tab)) return { tab, roll: '' }
  if (SUBPAGES.includes(tab)) return { tab, roll: rest.join('/') }
  return { tab: valid ? tab : 'home', roll: valid ? rest.join('/') : '' }
}

// Results menu tree from each result's `menu` path (built in results.js from kind, year and exam):
// Results ▾ → All results; Admission ▸ 2027; Exam ▸ 2026 ▸ Final. Shared labels share a submenu.
function resultTree(pick, allLabel) {
  const root = [{ id: 'results', href: '#results', label: allLabel, icon: 'folder' }]
  for (const r of RESULTS) {
    const path = r.menu?.length ? r.menu : [r.label]
    let list = root
    let key = 'g'
    path.slice(0, -1).forEach((g, depth) => {
      key += `/${pick(g)}`
      let node = list.find((n) => n.id === key)
      if (!node) {
        node = { id: key, label: pick(g), icon: depth === 0 ? r.icon : 'calendar', children: [] }
        list.push(node)
      }
      list = node.children
    })
    list.push({ id: r.id, href: `#${r.id}`, label: pick(path[path.length - 1]), icon: path.length === 1 ? r.icon : 'file' })
  }
  return root
}
const holds = (n, id) => n.id === id || !!n.children?.some((c) => holds(c, id))
// Ids of the submenus that lead to page `id` (so the phone menu opens on the current page).
function pathTo(nodes, id, acc = []) {
  for (const n of nodes) {
    if (n.id === id) return acc
    const p = n.children && pathTo(n.children, id, [...acc, n.id])
    if (p) return p
  }
  return null
}

// A submenu that flies out to the right, or to the left when there's no room.
function Flyout({ children }) {
  const ref = useRef(null)
  const [flip, setFlip] = useState(false)
  useLayoutEffect(() => {
    const r = ref.current?.getBoundingClientRect()
    if (r && r.right > window.innerWidth - 8) setFlip(true)
  }, [])
  return <div ref={ref} className={`nav-submenu ${flip ? 'flip' : ''}`}>{children}</div>
}

// Menu items, with nested submenus. `flyout`: submenus open beside the menu and follow the mouse
// (desktop). Otherwise they expand in place on tap (phones, and the burger menu).
// `open` is the list of open submenu ids, one per level.
function MenuItems({ nodes, depth = 0, open, setOpen, current, onPick, flyout, linkClass = '' }) {
  return nodes.map((n) => {
    if (!n.children) {
      return (
        <a key={n.id} href={n.href} className={`${linkClass} ${current === n.id ? 'active' : ''}`}
          aria-current={current === n.id ? 'page' : undefined} onClick={onPick}
          onMouseEnter={flyout ? () => setOpen(open.slice(0, depth)) : undefined}>
          <Icon name={n.icon} /> {n.label}{n.beta && <Beta label={n.beta} />}
        </a>
      )
    }
    const isOpen = open[depth] === n.id
    const openIt = () => setOpen([...open.slice(0, depth), n.id])
    const sub = <MenuItems nodes={n.children} depth={depth + 1} open={open} setOpen={setOpen} current={current}
      onPick={onPick} flyout={flyout} linkClass={linkClass} />
    return (
      <div key={n.id} className={`nav-sub ${isOpen ? 'open' : ''}`} onMouseEnter={flyout ? openIt : undefined}>
        <button type="button" className={`nav-sub-btn ${linkClass} ${holds(n, current) ? 'has-active' : ''}`}
          aria-haspopup="true" aria-expanded={isOpen}
          onClick={() => (isOpen ? setOpen(open.slice(0, depth)) : openIt())}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' && !isOpen) { e.preventDefault(); openIt() }
            if (e.key === 'ArrowLeft' && isOpen) { e.preventDefault(); setOpen(open.slice(0, depth)) }
          }}>
          <Icon name={n.icon} /> <span className="nav-sub-label">{n.label}</span>
          <Icon name="chevron" className="chev" />
        </button>
        {isOpen && (flyout ? <Flyout>{sub}</Flyout> : <div className="nav-submenu inline">{sub}</div>)}
      </div>
    )
  })
}

// "Results ▾" and "People ▾" in the menu bar. The bar scrolls sideways on phones, so the list is
// placed with position: fixed under the button instead of inside the bar.
function NavDropdown({ label, items, current, className = '' }) {
  const [pos, setPos] = useState(null)
  const [sub, setSub] = useState([])
  const btnRef = useRef(null)
  const menuRef = useRef(null)
  const open = pos !== null
  const close = () => setPos(null)
  const toggle = () => {
    if (open) return close()
    const r = btnRef.current.getBoundingClientRect()
    // Side-by-side submenus need a mouse and room; otherwise they open in place.
    const flyout = window.matchMedia('(hover: hover) and (min-width: 640px)').matches
    setSub(flyout ? [] : pathTo(items, current) || [])
    setPos({ top: r.bottom + 6, left: Math.max(8, Math.min(r.left, window.innerWidth - 228)), flyout })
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
  const active = items.some((i) => holds(i, current))
  return (
    <>
      <button type="button" ref={btnRef} className={`nav-drop ${className} ${active ? 'active' : ''}`}
        aria-haspopup="true" aria-expanded={open} onClick={toggle}>
        {label} <Icon name="caret" className="caret" />
      </button>
      {open && (
        <div className={`nav-menu ${pos.flyout ? 'flyout' : 'tap'}`} ref={menuRef} style={{ top: pos.top, left: pos.left }}>
          <MenuItems nodes={items} open={sub} setOpen={setSub} current={current} onPick={close} flyout={pos.flyout} />
        </div>
      )}
    </>
  )
}

// The Results tree inside the phone (burger) menu: submenus expand in place, the current page's open.
function BurgerTree({ nodes, current, onPick }) {
  const [open, setOpen] = useState(() => pathTo(nodes, current) || [])
  return <MenuItems nodes={nodes} open={open} setOpen={setOpen} current={current} onPick={onPick} linkClass="sub" />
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
  const notices = useNotices()
  const session = useSession()

  const setLang = (code) => {
    setLangState(code)
    try { localStorage.setItem('lang', code) } catch { /* storage blocked */ }
  }

  useEffect(() => {
    const onHash = () => setRoute(parseHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // Publish times from the admin panel's Settings are already applied to RESULTS (settings.js).
  const results = RESULTS
  const active = RESULTS.find((r) => r.id === route.tab)

  // Admin reports: the page name only. On a result page the rest of the address is a roll
  // number, which is never sent (trackLookup counts that a lookup happened).
  useEffect(() => {
    const isResult = RESULTS.some((r) => r.id === route.tab)
    trackView(route.tab || 'home', route.tab === 'blog' ? route.roll : '', lang)
    if (isResult) trackLookup(route.tab, route.roll)
  }, [route.tab, route.roll, lang]) // a language switch is not a new view (trackView skips repeats)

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

  const home = { href: '#home', id: 'home', label: t('home') }
  // Menu order (public site): Home · Results ▾ · People ▾ · Contact
  const resultItems = resultTree(pick, t('allResults'))
  const contact = { href: '#contact', id: 'contact', label: t('contact') }
  const more = [
    { id: 'about', href: '#about', label: t('about'), icon: 'school' },
    { id: 'gallery', href: '#gallery', label: t('gallery'), icon: 'camera', beta: t('beta') },
    { id: 'blog', href: '#blog', label: t('blog'), icon: 'edit', beta: t('beta') },
  ]
  const me = session ? { href: '#account', id: 'account', label: t('account') } : { href: '#login', id: 'login', label: t('login') }
  const people = PEOPLE.map((p) => ({ ...p, href: `#${p.id}`, label: t(p.id) }))
  const peoplePage = PEOPLE.some((p) => p.id === route.tab)

  useEffect(() => {
    document.documentElement.lang = lang
    const title = active ? `${pick(active.label)} — ${pick(SCHOOL.name)}`
      : route.tab === 'results' ? `${t('allResults')} — ${pick(SCHOOL.name)}`
        : PAGES.includes(route.tab) || SUBPAGES.includes(route.tab) || peoplePage ? `${t(route.tab)} — ${pick(SCHOOL.name)}` : pick(SCHOOL.name)
    // "Dev | …" on the dev server (npm run dev), so it isn't confused with the live site.
    document.title = import.meta.env.DEV ? `Dev | ${title}` : title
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
              <a className={`me-link no-print ${['account', 'login', 'signup'].includes(route.tab) ? 'active' : ''}`} href={me.href}
                aria-label={me.label} title={`${me.label} (${t('beta')})`}>
                {session?.username ? <b className="me-initial">{session.username.charAt(0).toUpperCase()}</b> : <Icon name="user" />}</a>
              <LangSwitch lang={lang} setLang={setLang} />
              <button type="button" className={`burger no-print ${navHidden ? 'show' : ''}`}
                aria-label={t('menu')} aria-expanded={showMenu} aria-controls="burger-menu"
                tabIndex={navHidden ? 0 : -1} onClick={() => setMenuOpen((o) => !o)}>
                <span /><span /><span />
              </button>
              {showMenu && (
                <div id="burger-menu" className="burger-menu no-print">
                  <a href={home.href} className={route.tab === home.id ? 'active' : ''}
                    onClick={() => setMenuOpen(false)}>{home.label}</a>
                  <div className="burger-group">{t('results')}</div>
                  <BurgerTree nodes={resultItems} current={route.tab} onPick={() => setMenuOpen(false)} />
                  <div className="burger-group">{t('people')}</div>
                  {people.map((l) => (
                    <a key={l.id} href={l.href} className={`sub ${route.tab === l.id ? 'active' : ''}`}
                      onClick={() => setMenuOpen(false)}><Icon name={l.icon} /> {l.label}</a>
                  ))}
                  <div className="burger-group">{t('more')}</div>
                  {more.map((l) => (
                    <a key={l.id} href={l.href} className={`sub ${route.tab === l.id ? 'active' : ''}`}
                      onClick={() => setMenuOpen(false)}><Icon name={l.icon} /> {l.label}{l.beta && <Beta label={l.beta} />}</a>
                  ))}
                  <a href={me.href} className={`sep ${route.tab === me.id ? 'active' : ''}`}
                    onClick={() => setMenuOpen(false)}>{me.label}<Beta label={t('beta')} /></a>
                  <a href={contact.href} className={route.tab === contact.id ? 'active' : ''}
                    onClick={() => setMenuOpen(false)}>{contact.label}</a>
                </div>
              )}
            </div>
          </div>
        </header>
        <nav className="main-nav no-print" aria-label="Main" ref={navRef}>
          <div className="nav-inner">
            <a href={home.href} className={route.tab === home.id ? 'active' : ''}>{home.label}</a>
            <NavDropdown label={t('results')} items={resultItems} current={route.tab} />
            <NavDropdown label={t('people')} items={people} current={route.tab} />
            <NavDropdown label={t('more')} items={more} current={route.tab} className="nav-more" />
            <a href={contact.href} className={route.tab === contact.id ? 'active' : ''}>{contact.label}</a>
          </div>
        </nav>

        <main>
          {active
            ? <ResultPage key={active.id} config={active} roll={route.roll} onRoll={setRoll} />
            : route.tab === 'results' ? <ResultsIndex results={results} />
              : route.tab === 'contact' ? <Contact />
              : route.tab === 'about' ? <About />
              : route.tab === 'terms' ? <Terms />
              : route.tab === 'privacy' ? <Privacy />
              : ['gallery', 'blog', 'login', 'signup', 'account'].includes(route.tab) ? (
                <Suspense fallback={<Loading />}>
                  {route.tab === 'gallery' ? <Gallery key={route.roll} album={route.roll} />
                    : route.tab === 'blog' ? <Blog key={route.roll} post={route.roll} />
                      : route.tab === 'login' ? <Login /> : route.tab === 'signup' ? <Signup /> : <Account sub={route.roll} />}
                </Suspense>
              )
              : peoplePage ? <People page={route.tab} />
                : <Home results={results} notices={notices || []} formatDate={(d) => formatNoticeDate(d, lang)} />}
        </main>

        <footer className="site-footer">
          <div className="footer-inner">
            <p className="footer-copy">
              <img src="./logo-192.png" alt="" width="28" height="28" />
              <span>© {i18n.num(YEAR)} <b>{pick(SCHOOL.name)}</b> · {t('allRights')}</span>
            </p>
            <Visitors />
            <div className="footer-links">
              <a href="#about">{t('about')}</a>
              <a href="#gallery">{t('gallery')}</a>
              <a href="#blog">{t('blog')}</a>
              <a href="#contact">{t('contact')}</a>
              <a href="#terms">{t('terms')}</a>
              <a href="#privacy">{t('privacy')}</a>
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
