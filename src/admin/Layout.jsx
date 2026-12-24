import { useEffect, useRef, useState } from 'react'
import { SCHOOL, RESULTS } from '../config.js'
import { useAdminT } from './adminI18n.js'
import Icon from '../Icon.jsx'
import Beta from '../Beta.jsx'

// Admin shell: sidebar navigation, top bar (page title, language, account menu).
function navGroups(t) {
  return [
    { label: t('overview'), items: [
      { id: 'dashboard', icon: 'dashboard', label: t('dashboard') },
      { id: 'reports', icon: 'chart', label: t('reportsNav'), beta: true },
    ] },
    { label: t('results'), items: [{ id: 'results', icon: 'folder', label: t('allResultsNav') }] },
    { label: t('content'), items: [
      { id: 'people', icon: 'people', label: t('people') },
      { id: 'notices', icon: 'notices', label: t('notices') },
      { id: 'pages', icon: 'file', label: t('pagesNav') },
      { id: 'gallery', icon: 'camera', label: t('galleryNav'), beta: true },
    ] },
    { label: t('community'), items: [
      { id: 'students', icon: 'students', label: t('studentsNav'), beta: true },
      { id: 'blog', icon: 'edit', label: t('blogNav'), beta: true },
    ] },
    { label: t('system'), items: [{ id: 'settings', icon: 'settings', label: t('settings') }] },
  ]
}

function LangSwitch({ lang, setLang }) {
  return (
    <div className="ad-lang" role="group" aria-label="Language / ভাষা">
      {[['en', 'EN'], ['bn', 'বাংলা']].map(([code, label]) => (
        <button key={code} type="button" lang={code} aria-pressed={lang === code} className={lang === code ? 'on' : ''}
          onClick={() => setLang(code)}>{label}</button>
      ))}
    </div>
  )
}

function UserMenu({ login, onSignOut }) {
  const { t } = useAdminT()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    const key = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', key) }
  }, [open])
  return (
    <div className="ad-user" ref={ref}>
      <button type="button" className="ad-user-btn" aria-haspopup="true" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="ad-avatar" aria-hidden>{(login || 'A').charAt(0).toUpperCase()}</span>
        <span className="ad-user-name">{login}</span>
        <Icon name="caret" className="caret" />
      </button>
      {open && (
        <div className="ad-menu" role="menu">
          <p className="ad-menu-head"><small>{t('signedInAs')}</small><b>{login}</b></p>
          <a role="menuitem" href="../" target="_blank" rel="noreferrer"><Icon name="globe" /> {t('viewSite')} <Icon name="external" className="ext" /></a>
          <a role="menuitem" href="#settings" onClick={() => setOpen(false)}><Icon name="settings" /> {t('settings')}</a>
          <button role="menuitem" type="button" className="ad-menu-danger" onClick={onSignOut}><Icon name="signout" /> {t('signOut')}</button>
        </div>
      )}
    </div>
  )
}

export default function Layout({ tab, onTab, login, onSignOut, lang, setLang, children }) {
  const { t, pick } = useAdminT()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('mhs-admin-sidebar') === 'small' } catch { return false }
  })
  const groups = navGroups(t)
  // One result's editor (#result/<id>) belongs to "All results" in the menu.
  const editing = tab.startsWith('result/') && RESULTS.find((r) => `result/${r.id}` === tab)
  const navTab = editing ? 'results' : tab
  const current = editing ? { id: tab, group: t('results'), label: pick(editing.label) }
    : groups.flatMap((g) => g.items.map((i) => ({ ...i, group: g.label }))).find((i) => i.id === tab)

  const toggleCollapse = () => setCollapsed((c) => {
    try { localStorage.setItem('mhs-admin-sidebar', c ? 'wide' : 'small') } catch { /* ignore */ }
    return !c
  })
  useEffect(() => {
    if (!mobileOpen) return
    const key = (e) => { if (e.key === 'Escape') setMobileOpen(false) }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [mobileOpen])

  return (
    <div className={`ad ${collapsed ? 'ad-small' : ''} ${mobileOpen ? 'ad-mobile-open' : ''}`}>
      <aside className="ad-side" aria-label={t('menu')}>
        <a className="ad-brand" href="#dashboard" onClick={(e) => { e.preventDefault(); onTab('dashboard'); setMobileOpen(false) }}>
          <img src="../logo-192.png" alt="" width="40" height="40" />
          <span className="ad-brand-text">
            <b lang={lang}>{pick(SCHOOL.name)}</b>
            <small>{t('adminPanel')}</small>
          </span>
        </a>
        <nav className="ad-nav">
          {groups.map((g) => (
            <div key={g.label} className="ad-group">
              <p className="ad-group-label">{g.label}</p>
              {g.items.map((i) => (
                <a key={i.id} href={`#${i.id}`} className={navTab === i.id ? 'active' : ''} title={collapsed ? i.label : undefined}
                  aria-current={tab === i.id ? 'page' : undefined}
                  onClick={(e) => { e.preventDefault(); onTab(i.id); setMobileOpen(false) }}>
                  <span className="ad-ico" aria-hidden><Icon name={i.icon} /></span>
                  <span className="ad-label">{i.label}{i.beta && <Beta />}</span>
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="ad-side-foot">
          <a href="../" target="_blank" rel="noreferrer" title={collapsed ? t('viewSite') : undefined}>
            <span className="ad-ico" aria-hidden><Icon name="globe" /></span><span className="ad-label">{t('viewSite')} <Icon name="external" className="ext" /></span>
          </a>
          <button type="button" className="ad-collapse" onClick={toggleCollapse} aria-label={collapsed ? t('expand') : t('collapse')}
            title={collapsed ? t('expand') : t('collapse')}>
            <span className="ad-ico" aria-hidden><Icon name={collapsed ? 'expand' : 'collapse'} /></span><span className="ad-label">{t('collapse')}</span>
          </button>
        </div>
      </aside>
      <div className="ad-scrim" onClick={() => setMobileOpen(false)} aria-hidden />

      <div className="ad-body">
        <header className="ad-top">
          <button type="button" className="ad-burger" aria-label={t('menu')} aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}>
            <span /><span /><span />
          </button>
          <div className="ad-title">
            {current && current.id !== 'dashboard' && <small>{current.group}</small>}
            <h1>{current ? current.label : t('dashboard')}</h1>
          </div>
          <div className="ad-tools">
            <LangSwitch lang={lang} setLang={setLang} />
            <UserMenu login={login} onSignOut={onSignOut} />
          </div>
        </header>
        <main className="ad-main" lang={tab === 'dashboard' ? lang : 'en'}>{children}</main>
      </div>
    </div>
  )
}
