import { useEffect, useMemo, useState } from 'react'
import { useT } from './i18n.js'
import { useNow } from './useNow.js'
import Countdown from './Countdown.jsx'
import { formatPublishTime } from './publishTime.js'
import { resultYears } from './results.js'
import { classFile } from './useResults.js'
import Icon from './Icon.jsx'
import './resultsIndex.css'

// #results: every result, year by year. Pick a year; admission and exams are listed with their
// classes and whether they are out, counting down, or not published yet.

// Is there a file for this result: any of its class files, or the older single <id>.json?
// (HEAD request: no download; dev servers answer missing files with index.html, so the type must be JSON)
const exists = (path) => fetch(`./results/${path}?t=${Date.now()}`, { method: 'HEAD', cache: 'no-store' })
  .then((r) => r.ok && /json/.test(r.headers.get('content-type') || ''), () => false)

function useUploaded({ id, dir, classes }) {
  const [state, setState] = useState(null) // null = checking
  const paths = (dir ? (classes || []).map((c) => classFile(dir, c)) : [`${id}.json`]).join('|')
  useEffect(() => {
    let cancelled = false
    Promise.all(paths.split('|').filter(Boolean).map(exists))
      .then((found) => !cancelled && setState(found.includes(true)))
    return () => { cancelled = true }
  }, [paths])
  return state
}

function Row({ r, now }) {
  const { t, pick, lang } = useT()
  const uploaded = useUploaded(r)
  const before = r.publishAt && new Date(r.publishAt).getTime() > now
  const live = uploaded && !before
  const name = r.kind === 'exam' ? pick(r.typeName) : t('admissionKind')
  return (
    <a className={`ri-row ${live ? 'is-live' : ''}`} href={`#${r.id}`}>
      <span className="ri-icon" aria-hidden><Icon name={r.icon} /></span>
      <span className="ri-main">
        <b>{name}</b>
        <span className="ri-meta">
          {r.classesLabel && <span className="ri-chip">{pick(r.classesLabel)}</span>}
          <span className="muted">{pick(r.title)}</span>
        </span>
      </span>
      <span className="ri-status">
        {uploaded === null ? <span className="pill">…</span>
          : live ? <span className="pill live">● {t('published')}</span>
            : before ? (
              <>
                <span className="pill soon">{t('opens', { date: formatPublishTime(r.publishAt, lang) })}</span>
                <Countdown target={r.publishAt} now={now} />
              </>
            ) : <span className="pill soon">{t('notUploadedYet')}</span>}
      </span>
      <span className="ri-go">{live ? t('checkNow') : t('viewDetails')} <Icon name="next" /></span>
    </a>
  )
}

export default function ResultsIndex({ results }) {
  const { t, num } = useT()
  const now = useNow(1000)
  const years = useMemo(() => resultYears(results), [results])
  const [year, setYear] = useState(() => years[0] || '')
  const shown = results.filter((r) => r.year === year)
  const groups = [
    { kind: 'admission', title: t('admissionKind'), list: shown.filter((r) => r.kind === 'admission') },
    { kind: 'exam', title: t('examsKind'), list: shown.filter((r) => r.kind === 'exam') },
  ].filter((g) => g.list.length)

  return (
    <div className="ri">
      <section className="card ri-head">
        <div>
          <h2>{t('allResults')}</h2>
          <p className="muted">{t('resultsIndexIntro')}</p>
        </div>
        {years.length > 0 && (
          <div className="ri-years" role="group" aria-label={t('year')}>
            {years.map((y) => (
              <button key={y} type="button" className={y === year ? 'on' : ''} aria-pressed={y === year} onClick={() => setYear(y)}>
                {num(y)}
              </button>
            ))}
          </div>
        )}
      </section>

      {groups.length === 0 ? (
        <section className="card"><p className="muted">{t('noResultsYear')}</p></section>
      ) : groups.map((g) => (
        <section key={g.kind} className="ri-group">
          <h3><Icon name={g.kind} /> {g.title} <span className="muted">{num(year)}</span></h3>
          <div className="ri-list">
            {g.list.map((r) => <Row key={r.id} r={r} now={now} />)}
          </div>
        </section>
      ))}
    </div>
  )
}
