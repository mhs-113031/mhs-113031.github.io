import { useCallback, useEffect, useRef, useState } from 'react'
import { RESULTS } from '../config.js'
import { api } from './peopleApi.js'
import { actionsUrl } from './github.js'
import { useAdminT } from './adminI18n.js'
import Icon from '../Icon.jsx'

// Overview of what is on the website now, quick actions, and recent changes.

const getJson = (path) => fetch(`../${path}?t=${Date.now()}`, { cache: 'no-store' })
  .then((r) => (r.ok ? r.json() : null)).catch(() => null)

// Students on the site for a result: its class files added up (or its older single file); null if none.
async function studentCount(r) {
  if (!r.dir) return (await getJson(`results/${r.id}.json`))?.rows?.length ?? null
  const files = await Promise.all((r.classes || []).map((c) => getJson(`results/${r.dir}/${encodeURIComponent(c)}.json`)))
  const found = files.filter((f) => Array.isArray(f?.rows))
  return found.length ? found.reduce((n, f) => n + f.rows.length, 0) : null
}

// The results worth a card: the newest year's, plus any still counting down.
function featured(now) {
  const newest = RESULTS.reduce((y, r) => Math.max(y, Number(r.year) || 0), 0)
  return RESULTS.filter((r) => Number(r.year) === newest || (r.publishAt && new Date(r.publishAt).getTime() > now)).slice(0, 4)
}

function useSiteData(list) {
  const [data, setData] = useState(null)
  useEffect(() => {
    let cancelled = false
    Promise.all([
      Promise.all(list.map(studentCount)),
      getJson('people/people.json'),
      getJson('notices.json'),
    ]).then(([results, people, notices]) => {
      if (cancelled) return
      setData({
        results: Object.fromEntries(list.map((r, i) => [r.id, results[i]])),
        teachers: people?.teachers?.length ?? 0,
        staff: people?.staff?.length ?? 0,
        notices: (Array.isArray(notices) ? notices : notices?.notices || []).filter((n) => n?.active !== false).length,
      })
    })
    return () => { cancelled = true }
  }, [list])
  return data
}

const PAGE = 20

// Latest deploy run, plus the change history one page at a time (more is loaded as the list scrolls).
function useActivity() {
  const [run, setRun] = useState(null)
  const [state, setState] = useState({ status: 'loading', commits: [], page: 0, done: false })
  const busy = useRef(false)

  useEffect(() => {
    let cancelled = false
    api('/actions/runs?per_page=1').then((r) => !cancelled && setRun(r?.workflow_runs?.[0] || null)).catch(() => {})
    return () => { cancelled = true }
  }, [])

  const pos = useRef({ page: 0, done: false })
  const loadMore = useCallback(() => {
    if (busy.current || pos.current.done) return
    busy.current = true
    const page = pos.current.page + 1
    setState((cur) => (cur.status === 'error' ? { ...cur, status: 'loading' } : cur))
    api(`/commits?per_page=${PAGE}&page=${page}`)
      .then((list) => {
        pos.current = { page, done: list.length < PAGE }
        setState((cur) => ({
          status: 'ready', page, done: list.length < PAGE,
          commits: [...cur.commits, ...list.filter((c) => !cur.commits.some((o) => o.sha === c.sha))],
        }))
      })
      .catch((e) => setState((cur) => ({ ...cur, status: cur.commits.length ? 'ready' : 'error', error: e.message })))
      .finally(() => { busy.current = false })
  }, [])

  useEffect(() => { loadMore() }, [loadMore])
  return { ...state, run, loadMore }
}

// Calls onHit whenever the sentinel scrolls into view inside the scroll box.
function useSentinel(onHit, active) {
  const box = useRef(null), end = useRef(null)
  useEffect(() => {
    if (!active || !end.current) return
    const io = new IntersectionObserver((es) => es[0].isIntersecting && onHit(), { root: box.current, rootMargin: '120px' })
    io.observe(end.current)
    return () => io.disconnect()
  }, [onHit, active])
  return [box, end]
}

function useAgo() {
  const { t, num } = useAdminT()
  const [now] = useState(() => Date.now())
  return (iso) => {
    const m = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000))
    if (m < 1) return t('justNow')
    const v = m < 60 ? `${num(m)}m` : m < 1440 ? `${num(Math.round(m / 60))}h` : `${num(Math.round(m / 1440))}d`
    return t('ago', { t: v })
  }
}

export default function Dashboard({ login, onTab }) {
  const { t, num, pick, locale } = useAdminT()
  const [now] = useState(() => Date.now())
  const [cards] = useState(() => featured(now))
  const site = useSiteData(cards)
  const activity = useActivity()
  const ago = useAgo()
  const [scrollBox, sentinel] = useSentinel(activity.loadMore, activity.status === 'ready' && !activity.done)
  const go = (id) => (e) => { e.preventDefault(); onTab(id) }
  const when = (iso) => new Date(iso).toLocaleString(locale, { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

  const run = activity.run
  const deploy = !run ? null
    : run.status !== 'completed' ? { cls: 'run', text: t('deployRunning') }
      : run.conclusion === 'success' ? { cls: 'ok', text: t('deployOk') } : { cls: 'bad', text: t('deployFailed') }

  return (
    <div className="db">
      <section className="db-hello">
        <div>
          <h2>{t('welcome')}, {login}</h2>
          <p>{t('welcomeSub')}</p>
        </div>
        {deploy && (
          <a className={`db-deploy ${deploy.cls}`} href={actionsUrl} target="_blank" rel="noreferrer">
            <span className="dot" aria-hidden /> {t('deploy')}: <b>{deploy.text}</b>
          </a>
        )}
      </section>

      <section className="db-cards">
        {cards.map((r) => {
          const rows = site?.results?.[r.id]
          const open = !r.publishAt || new Date(r.publishAt).getTime() <= now
          return (
            <a key={r.id} className="db-card" href={`#result/${r.id}`} onClick={go(`result/${r.id}`)}>
              <span className="db-ico" aria-hidden><Icon name={r.icon} /></span>
              <small>{pick(r.label)}</small>
              {site == null ? <b className="db-big">…</b>
                : rows == null ? <b className="db-big muted-big">{t('notUploaded')}</b>
                  : <b className="db-big">{t('students', { n: num(rows) })}</b>}
              <span className={`db-tag ${open ? 'ok' : 'soon'}`}>
                {!r.publishAt ? t('noCountdown') : open ? t('openNow') : t('opensAt', { date: when(r.publishAt) })}
              </span>
            </a>
          )
        })}
        <a className="db-card" href="#people" onClick={go('people')}>
          <span className="db-ico" aria-hidden><Icon name="teachers" /></span>
          <small>{t('people')}</small>
          <b className="db-big">{site ? `${num(site.teachers)} + ${num(site.staff)}` : '…'}</b>
          <span className="db-tag">{t('teachers')} + {t('staff')}</span>
        </a>
        <a className="db-card" href="#notices" onClick={go('notices')}>
          <span className="db-ico" aria-hidden><Icon name="notices" /></span>
          <small>{t('notices')}</small>
          <b className="db-big">{site ? num(site.notices) : '…'}</b>
          <span className="db-tag">{t('activeNotices')}</span>
        </a>
      </section>

      <div className="db-split">
        <section className="card db-actions">
          <h3>{t('quickActions')}</h3>
          <a href="#results" onClick={go('results')}><Icon name="upload" />{t('qaUpload')}</a>
          <a href="#results" onClick={go('results')}><Icon name="clock" />{t('qaPublishTime')}</a>
          <a href="#people" onClick={go('people')}><Icon name="plus" />{t('qaPerson')}</a>
          <a href="#notices" onClick={go('notices')}><Icon name="notices" />{t('qaNotice')}</a>
          <a href="../" target="_blank" rel="noreferrer"><Icon name="globe" />{t('qaSite')} <Icon name="external" className="ext" /></a>
        </section>

        <section className="card db-recent">
          <h3>{t('recent')}</h3>
          <p className="muted small">{t('recentSub')}</p>
          <div className="db-scroll" ref={scrollBox}>
            {activity.status === 'error' && <p className="muted">{t('couldNotLoad')}: {activity.error}</p>}
            <ul className="db-feed">
              {activity.commits.map((c) => (
                <li key={c.sha}>
                  <span className="db-feed-dot" aria-hidden />
                  <div>
                    <a href={c.html_url} target="_blank" rel="noreferrer" lang="en" title={c.commit.message.split('\n')[0]}>{c.commit.message.split('\n')[0]}</a>
                    <small className="muted" title={when(c.commit.author.date)}>{ago(c.commit.author.date)} · {c.author?.login || c.commit.author.name}</small>
                  </div>
                </li>
              ))}
            </ul>
            {activity.status === 'loading' && <p className="muted small db-more">{t('loading')}</p>}
            {activity.status === 'ready' && !activity.done && <div ref={sentinel} className="db-more"><p className="muted small">{t('loading')}</p></div>}
            {activity.status === 'ready' && activity.done && activity.commits.length > 0 && <p className="muted small db-more">{t('feedEnd')}</p>}
          </div>
        </section>
      </div>
    </div>
  )
}
