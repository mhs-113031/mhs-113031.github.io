import { useEffect, useMemo, useRef, useState } from 'react'
import {
  useResults, findKeyColumn, findNameColumn, findStatusColumn, findMeritColumn, findClassColumn, norm, statusKind, hasMarksSheet,
} from './useResults.js'
import Countdown from './Countdown.jsx'
import { formatPublishTime } from './publishTime.js'
import { useNow } from './useNow.js'
import { useT, formatPhone } from './i18n.js'
import { SCHOOL } from './config.js'
import ResultSheet from './ResultSheet.jsx'
import { turnOffPreview } from './preview.js'
import Icon from './Icon.jsx'

const PAGE = 50
// Wider results (e.g. per-subject marks) show only the first columns in the full list;
// the result card always shows everything.
const LIST_MAX_COLS = 8
const POLL_MS = 30000

function Badge({ value }) {
  return <span className={`badge ${statusKind(value)}`}>{value}</span>
}

function Pending({ config, now, checking }) {
  const { t, pick, lang } = useT()
  const target = config.publishAt && new Date(config.publishAt).getTime()
  const before = target && now < target
  return (
    <section className="card pending">
      <div className="pending-icon" aria-hidden><Icon name={before ? 'waiting' : 'refresh'} /></div>
      <h2>{pick(config.title)}</h2>
      {/* The exact time comes from the schedule; the fixed text is only for results without a time. */}
      {target
        ? (
          <p className="pub-when">
            <span>{t(before ? 'publishesOn' : 'scheduledFor')}</span>
            <strong>{formatPublishTime(config.publishAt, lang)}</strong>
            <small>{t('bdTime')}</small>
          </p>
        )
        : <p className="lead">{pick(config.pendingText)}</p>}
      {before && <Countdown target={config.publishAt} now={now} />}
      {target && !before && (
        <p className="checking" aria-live="polite">
          <span className="spinner" aria-hidden /> {checking ? t('checking') : t('publishingShortly')}
        </p>
      )}
      {before && <p className="muted small">{t('autoShow')}</p>}
    </section>
  )
}

const VERDICT = {
  ok: { icon: 'trophy', heading: 'congrats' },
  wait: { icon: 'waiting', heading: 'waiting' },
  bad: { icon: 'info', heading: 'result' },
  neutral: { icon: 'file', heading: 'result' },
}

// Results with many columns (per-subject marks): the first SUMMARY_COLS go in the summary,
// the rest in a compact "subject-wise marks" table.
const SUMMARY_COLS = 10

function ResultCard({ row, columns, allColumns = columns, cols, onShare, shared, onClose }) {
  const { t, num } = useT()
  const status = cols.status ? row[cols.status] : ''
  const kind = statusKind(status)
  const v = VERDICT[kind]
  const merit = cols.merit && row[cols.merit]
  const rest = columns.filter((c) => c !== cols.name && c !== cols.status)
  // Split by position in the original file, so hidden empty columns don't shift the boundary.
  const wide = allColumns.length > SUMMARY_COLS + 2
  const summary = wide ? rest.filter((c) => allColumns.indexOf(c) < SUMMARY_COLS) : rest
  const marks = wide ? rest.filter((c) => allColumns.indexOf(c) >= SUMMARY_COLS) : []
  return (
    <article className={`verdict ${kind}`} aria-live="polite">
      <div className="verdict-head">
        <span className="verdict-icon"><Icon name={v.icon} /></span>
        <div>
          <p className="verdict-title">{t(v.heading)}</p>
          {status && <p className="verdict-status">{kind === 'wait' && merit ? t('waitingPos', { n: num(merit) }) : status}</p>}
        </div>
        {onClose && (
          <button type="button" className="rm-close no-print" aria-label={t('close')} onClick={onClose}>×</button>
        )}
      </div>
      <div className="verdict-body">
        {cols.name && <p className="verdict-name">{row[cols.name]}</p>}
        {wide && <h4 className="verdict-sub">{t('summary')}</h4>}
        <dl>
          {summary.map((c) => (
            <div key={c}>
              <dt>{c}</dt>
              <dd>{row[c] || '—'}</dd>
            </div>
          ))}
        </dl>
        {marks.length > 0 && (
          <>
            <h4 className="verdict-sub">{t('subjectMarks')}</h4>
            <table className="marks">
              <tbody>
                {marks.map((c) => (
                  <tr key={c} className={/total|result|gpa|grade/i.test(c) ? 'strong' : ''}>
                    <th scope="row">{c}</th>
                    <td>{row[c] ? (/result|grade/i.test(c) ? <Badge value={row[c]} /> : row[c]) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
        <div className="verdict-actions no-print">
          <button className="secondary" onClick={() => window.print()}><Icon name="print" /> {t('print')}</button>
          {onShare && <button className="secondary" onClick={onShare}>{shared ? <><Icon name="check" /> {t('copied')}</> : <><Icon name="link" /> {t('share')}</>}</button>}
        </div>
      </div>
    </article>
  )
}

export default function ResultPage({ config, roll, onRoll }) {
  const { t, num, pick, locale } = useT()
  const title = pick(config.title)
  const state = useResults(config.id, config.publishAt)
  const { status, data, reload } = state
  const now = useNow(1000)
  // With a "Class" column the route is "class/roll" (e.g. "6/12").
  const split = (r) => {
    const i = (r || '').indexOf('/')
    return i < 0 ? ['', r || ''] : [r.slice(0, i), r.slice(i + 1)]
  }
  const [routeCls, routeRoll] = split(roll)
  const [query, setQuery] = useState(routeRoll)
  const [cls, setCls] = useState(routeCls)
  const [needCls, setNeedCls] = useState(false)
  const [filter, setFilter] = useState('')
  const [chip, setChip] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [shared, setShared] = useState(false)
  const [checking, setChecking] = useState(false)
  const inputRef = useRef(null)

  // Auto-check for the result once publish time has passed.
  const target = config.publishAt ? new Date(config.publishAt).getTime() : null
  const due = status === 'unpublished' && target && now >= target - 5000
  useEffect(() => {
    if (!due) return
    let t
    const check = () => {
      setChecking(true)
      reload()
      setTimeout(() => setChecking(false), 1200)
      t = setTimeout(check, POLL_MS + Math.random() * 10000)
    }
    t = setTimeout(check, Math.random() * 8000)
    return () => clearTimeout(t)
  }, [due, reload])

  // Keep the box in sync when the URL changes (e.g. back button).
  const [prevRoll, setPrevRoll] = useState(roll)
  if (roll !== prevRoll) {
    setPrevRoll(roll); setQuery(routeRoll)
    if (routeCls) setCls(routeCls)
  }

  const allColumns = useMemo(() => data?.columns || [], [data])
  const classCol = useMemo(() => findClassColumn(allColumns), [allColumns])
  const classes = useMemo(
    () => (classCol && data ? [...new Set(data.rows.map((r) => r[classCol]).filter(Boolean))] : []),
    [classCol, data])
  const hasClasses = classes.length > 0
  // The rows of the chosen class (all rows if the file has no classes or none is chosen yet).
  const rows = useMemo(() => {
    if (!data) return []
    return hasClasses && cls ? data.rows.filter((r) => norm(r[classCol]) === norm(cls)) : data.rows
  }, [data, hasClasses, cls, classCol])
  // Hide columns that no student in these rows uses (e.g. Class 9 subjects for Class 6).
  const columns = useMemo(() => allColumns.filter((c) => rows.some((r) => r[c])), [allColumns, rows])
  const listColumns = useMemo(() => {
    const lc = hasClasses && cls ? columns.filter((c) => c !== classCol) : columns
    return lc.length > LIST_MAX_COLS + 2 ? lc.slice(0, LIST_MAX_COLS) : lc
  }, [columns, hasClasses, cls, classCol])
  const cols = useMemo(() => ({
    key: findKeyColumn(allColumns),
    name: findNameColumn(allColumns),
    status: findStatusColumn(allColumns),
    merit: findMeritColumn(allColumns),
  }), [allColumns])
  const searchRoll = hasClasses ? routeRoll : roll
  const sheetMode = hasMarksSheet(allColumns)
  const classCounts = useMemo(() => {
    const m = new Map()
    if (hasClasses) for (const r of data.rows) m.set(r[classCol], (m.get(r[classCol]) || 0) + 1)
    return m
  }, [data, hasClasses, classCol])


  const matches = useMemo(() => {
    if (!data || !searchRoll || (hasClasses && !routeCls)) return null
    return rows.filter((r) => norm(r[cols.key]) === norm(searchRoll))
  }, [data, rows, cols.key, searchRoll, hasClasses, routeCls])

  const filtered = useMemo(() => {
    const f = norm(filter)
    return rows.filter((r) =>
      (!chip || (r[cols.status] || '—') === chip) &&
      (!f || listColumns.some((c) => norm(r[c]).includes(f))))
  }, [rows, filter, chip, listColumns, cols.status])

  const chips = useMemo(() => {
    if (!data || !cols.status) return null
    const m = new Map()
    for (const r of rows) {
      const v = r[cols.status] || '—'
      m.set(v, (m.get(v) || 0) + 1)
    }
    return m.size <= 6 ? [...m.entries()] : null
  }, [data, rows, cols.status])

  if (status === 'loading') {
    return (
      <section className="card" aria-busy="true">
        <div className="skeleton h" /><div className="skeleton" /><div className="skeleton short" />
      </section>
    )
  }

  if (status === 'error') {
    return (
      <section className="card pending">
        <div className="pending-icon" aria-hidden><Icon name="warning" /></div>
        <h2>{title}</h2>
        <p className="lead">{t('loadError')}</p>
        <button onClick={reload}>{t('tryAgain')}</button>
      </section>
    )
  }

  if (status === 'unpublished') return <Pending config={config} now={now} checking={checking} />

  const submit = (e) => {
    e.preventDefault()
    const q = query.trim()
    setShared(false)
    if (hasClasses && !cls) { setNeedCls(true); return }
    onRoll(hasClasses && q ? `${cls}/${q}` : q)
    if (!q) inputRef.current?.focus()
  }

  const classLabel = (c) => (/^\d+$/.test(c) ? t('classN', { n: num(c) }) : c)

  const pickClass = (c) => {
    setCls(c); setNeedCls(false); setChip(''); setFilter(''); setLimit(PAGE)
    // Re-run an existing search in the newly chosen class.
    if (routeRoll && hasClasses) onRoll(`${c}/${routeRoll}`)
  }

  const share = async () => {
    const url = window.location.href
    const text = `${pick(data.title) || title} — ${hasClasses ? `${t('classN', { n: routeCls })}, ` : ''}${cols.key} ${searchRoll}`
    try {
      if (navigator.share) await navigator.share({ title: text, url })
      else { await navigator.clipboard.writeText(url); setShared(true) }
    } catch { /* user cancelled */ }
  }

  const openRow = (r) => {
    if (hasClasses) setCls(r[classCol])
    onRoll(hasClasses ? `${r[classCol]}/${r[cols.key]}` : r[cols.key])
    window.scrollTo({ top: 0 })
  }

  // Preview mode (admin only): the public still sees the countdown.
  const banner = state.preview && (
    <div className="preview-banner no-print" role="status">
      <span><Icon name="eye" /> {t('previewOn', { date: new Date(config.publishAt).toLocaleString(locale, {
        timeZone: 'Asia/Dhaka', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true }) })}</span>
      <button className="secondary" onClick={turnOffPreview}>{t('previewOff')}</button>
    </div>
  )

  // Details page: one student's result card.
  if (matches && matches.length > 0) {
    return (
      <>
        {banner}
        <div className="detail-bar no-print">
          <button className="secondary" onClick={() => { onRoll(''); window.scrollTo({ top: 0 }) }}><Icon name="back" /> {t('backToList')}</button>
          <div className="detail-actions">
            <button className="secondary" onClick={() => window.print()}><Icon name="print" /> {t('print')}</button>
            <button className="secondary" onClick={share}>{shared ? <><Icon name="check" /> {t('copied')}</> : <><Icon name="link" /> {t('share')}</>}</button>
          </div>
        </div>
        {matches.map((row, i) => (sheetMode
          ? <ResultSheet key={i} row={row} config={config} />
          : <ResultCard key={i} row={row} columns={columns} allColumns={allColumns} cols={cols} onShare={share} shared={shared} />))}
      </>
    )
  }

  return (
    <>
      {banner}
      <section className="card search-card">
        <div className="title-row">
          <div>
            <h2>{pick(data.title) || title}</h2>
            {data.subtitle && <p className="muted">{pick(data.subtitle)}</p>}
          </div>
          <span className="pill live">● {t('published')}</span>
        </div>

        <form className="search" onSubmit={submit} role="search">
          {hasClasses && (
            <fieldset className="class-pick">
              <legend>{t('selectClass')}</legend>
              <div className="chips" role="radiogroup">
                {classes.map((c) => (
                  <button key={c} type="button" role="radio" aria-checked={norm(cls) === norm(c)}
                    className={`chip ${norm(cls) === norm(c) ? 'on' : ''}`} onClick={() => pickClass(c)}>
                    {classLabel(c)}
                  </button>
                ))}
              </div>
              {needCls && <p className="alert bad" role="alert">{t('pickClassFirst')}</p>}
            </fieldset>
          )}
          <label htmlFor={`q-${config.id}`}>{t('enterKey', { key: cols.key })}</label>
          <div className="search-row">
            <div className="input-wrap">
              <input
                id={`q-${config.id}`}
                ref={inputRef}
                inputMode="numeric"
                autoComplete="off"
                enterKeyHint="search"
                placeholder={t('eg', { v: rows[0]?.[cols.key] ?? '' })}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query && (
                <button type="button" className="clear" aria-label={t('clear')}
                  onClick={() => { setQuery(''); onRoll(''); inputRef.current?.focus() }}>×</button>
              )}
            </div>
            <button type="submit">{t('checkResult')}</button>
          </div>
        </form>

        {matches && matches.length === 0 && (
          <div className="alert bad" role="alert">
            <strong>{hasClasses
              ? t('notFoundClass', { cls: num(routeCls), key: cols.key, roll: searchRoll })
              : t('notFound', { key: cols.key, roll })}</strong>
            <span>{t('notFoundHelp')}</span>
            {SCHOOL.contact && (
              <a className="tel" href={`tel:${SCHOOL.contact}`}><Icon name="phone" /> {t('contactHelp', { phone: num(formatPhone(SCHOOL.contact)) })}</a>
            )}
          </div>
        )}
      </section>

      {hasClasses && !cls ? (
        <section className="card list-card class-gate no-print">
          <h3>{t('classList')}</h3>
          <p className="muted">{t('pickClassList')}</p>
          <div className="class-grid">
            {classes.map((c) => (
              <button key={c} type="button" className="class-btn" onClick={() => pickClass(c)}>
                <b>{classLabel(c)}</b>
                <span>{t('studentsN', { n: num(classCounts.get(c) || 0) })}</span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <section className="card list-card">
          <div className="list-head">
            <h3>{hasClasses ? t('classList') : t('fullList')}{hasClasses && cls ? ` · ${classLabel(cls)}` : ''} <span className="muted">({num(rows.length)})</span></h3>
            <input
              className="filter no-print"
              type="search"
              placeholder={t('filterPlaceholder')}
              value={filter}
              onChange={(e) => { setFilter(e.target.value); setLimit(PAGE) }}
            />
          </div>

          {hasClasses && (
            <div className="chips class-tabs no-print" role="tablist" aria-label={t('selectClass')}>
              {classes.map((c) => (
                <button key={c} type="button" role="tab" aria-selected={norm(cls) === norm(c)}
                  className={`chip ${norm(cls) === norm(c) ? 'on' : ''}`} onClick={() => pickClass(c)}>
                  {classLabel(c)} <b>{num(classCounts.get(c) || 0)}</b>
                </button>
              ))}
            </div>
          )}

          {chips && chips.length > 1 && (
            <div className="chips no-print" role="group" aria-label={t('filterByStatus')}>
              <button className={`chip ${!chip ? 'on' : ''}`} onClick={() => { setChip(''); setLimit(PAGE) }}>
                {t('all')} <b>{num(rows.length)}</b>
              </button>
              {chips.map(([s, n]) => (
                <button key={s} className={`chip ${statusKind(s)} ${chip === s ? 'on' : ''}`}
                  onClick={() => { setChip(chip === s ? '' : s); setLimit(PAGE) }}>
                  {s} <b>{num(n)}</b>
                </button>
              ))}
            </div>
          )}

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {listColumns.map((c) => <th key={c}>{c}</th>)}
                  <th className="view-col"><span className="sr-only">{t('fullResult')}</span></th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, limit).map((r, i) => (
                  <tr key={i} onClick={() => openRow(r)}>
                    {listColumns.map((c) => (
                      <td key={c}>{c === cols.status && r[c] ? <Badge value={r[c]} /> : r[c]}</td>
                    ))}
                    <td className="view-col">
                      <button type="button" className="view-btn" onClick={(e) => { e.stopPropagation(); openRow(r) }}>
                        {t('view')}
                      </button>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr><td colSpan={listColumns.length + 1} className="empty">{t('noMatch')}</td></tr>
                )}
              </tbody>
            </table>
          </div>
          {filtered.length > limit && (
            <button className="secondary more no-print" onClick={() => setLimit(limit + PAGE * 2)}>
              {t('showMore', { n: num(filtered.length - limit) })}
            </button>
          )}
          {data.updated && <p className="muted small">{t('lastUpdated', { v: data.updated })}</p>}
        </section>
      )}

    </>
  )
}
