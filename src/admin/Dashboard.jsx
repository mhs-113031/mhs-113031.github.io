import { useEffect, useState } from 'react'
import { RESULTS } from '../config.js'
import { api } from './peopleApi.js'
import { actionsUrl } from './github.js'
import { useAdminT } from './adminI18n.js'
import Icon from '../Icon.jsx'

// Overview of what is on the website now, quick actions, and recent changes.

const getJson = (path) => fetch(`../${path}?t=${Date.now()}`, { cache: 'no-store' })
  .then((r) => (r.ok ? r.json() : null)).catch(() => null)

function useSiteData() {
  const [data, setData] = useState(null)
  useEffect(() => {
    let cancelled = false
    Promise.all([
      Promise.all(RESULTS.map((r) => getJson(`results/${r.id}.json`))),
      getJson('people/people.json'),
      getJson('notices.json'),
    ]).then(([results, people, notices]) => {
      if (cancelled) return
      setData({
        results: Object.fromEntries(RESULTS.map((r, i) => [r.id, results[i]?.rows?.length ?? null])),
        teachers: people?.teachers?.length ?? 0,
        staff: people?.staff?.length ?? 0,
        notices: (Array.isArray(notices) ? notices : notices?.notices || []).length,
      })
    })
    return () => { cancelled = true }
  }, [])
  return data
}

function useActivity() {
  const [state, setState] = useState({ status: 'loading' })
  useEffect(() => {
    let cancelled = false
    Promise.all([
      api('/commits?per_page=8'),
      api('/actions/runs?per_page=1').catch(() => null),
    ]).then(([commits, runs]) => {
      if (!cancelled) setState({ status: 'ready', commits, run: runs?.workflow_runs?.[0] || null })
    }).catch((e) => !cancelled && setState({ status: 'error', error: e.message }))
    return () => { cancelled = true }
  }, [])
  return state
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
  const site = useSiteData()
  const activity = useActivity()
  const ago = useAgo()
  const [now] = useState(() => Date.now())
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
        {RESULTS.map((r) => {
          const rows = site?.results?.[r.id]
          const open = !r.publishAt || new Date(r.publishAt).getTime() <= now
          return (
            <a key={r.id} className="db-card" href={`#${r.id}`} onClick={go(r.id)}>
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
          <a href={`#${RESULTS[0].id}`} onClick={go(RESULTS[0].id)}><Icon name="upload" />{t('qaUpload')}</a>
          <a href="#settings" onClick={go('settings')}><Icon name="clock" />{t('qaPublishTime')}</a>
          <a href="#people" onClick={go('people')}><Icon name="plus" />{t('qaPerson')}</a>
          <a href="#notices" onClick={go('notices')}><Icon name="notices" />{t('qaNotice')}</a>
          <a href="../" target="_blank" rel="noreferrer"><Icon name="globe" />{t('qaSite')} <Icon name="external" className="ext" /></a>
        </section>

        <section className="card db-recent">
          <h3>{t('recent')}</h3>
          <p className="muted small">{t('recentSub')}</p>
          {activity.status === 'loading' && <p className="muted">{t('loading')}</p>}
          {activity.status === 'error' && <p className="muted">{t('couldNotLoad')}: {activity.error}</p>}
          {activity.status === 'ready' && (
            <ul className="db-feed">
              {activity.commits.map((c) => (
                <li key={c.sha}>
                  <span className="db-feed-dot" aria-hidden />
                  <div>
                    <a href={c.html_url} target="_blank" rel="noreferrer" lang="en">{c.commit.message.split('\n')[0]}</a>
                    <small className="muted">{ago(c.commit.author.date)} · {c.author?.login || c.commit.author.name}</small>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
