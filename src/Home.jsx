import { SCHOOL, RESULTS } from './config.js'
import { useResults } from './useResults.js'
import { usePeople } from './usePeople.js'
import { useNow } from './useNow.js'
import Countdown from './Countdown.jsx'
import { formatPublishTime } from './publishTime.js'
import { useT } from './i18n.js'
import Icon from './Icon.jsx'

const FbIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.23 2.68.23v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07z"/></svg>
)

function ResultTile({ r, now }) {
  const { t, pick, lang } = useT()
  const { status } = useResults(r.id, r.publishAt)
  const live = status === 'ready'
  const waiting = !live && status !== 'loading' && r.publishAt && new Date(r.publishAt).getTime() > now
  return (
    <a className={`r-tile ${live ? 'is-live' : 'is-soon'}`} href={`#${r.id}`}>
      <span className="r-icon"><Icon name={r.icon} /></span>
      <div className="r-body">
        {live ? <span className="pill live">● {t('published')}</span>
          : status === 'loading' ? <span className="pill">…</span>
            : <span className="pill soon">{t('comingSoon')}</span>}
        <h3>{pick(r.label)}</h3>
        <p className="muted">{pick(r.description)}</p>
        {!live && r.publishAt && (
          <p className="r-when"><Icon name="clock" /> <span>{formatPublishTime(r.publishAt, lang)}</span></p>
        )}
        {waiting && <div className="r-countdown"><Countdown target={r.publishAt} now={now} /></div>}
      </div>
      <span className="r-cta">{live ? t('checkNow') : t('viewDetails')} <Icon name="next" /></span>
    </a>
  )
}

// The next result that is still waiting for its publish time.
function NextResult({ now, results }) {
  const { t, pick } = useT()
  const next = results.filter((r) => r.publishAt && new Date(r.publishAt).getTime() > now)
    .sort((a, b) => new Date(a.publishAt) - new Date(b.publishAt))[0]
  if (!next) return null
  return (
    <div className="hero-next">
      <span className="hero-next-label">{t('nextResult', { name: pick(next.label) })}</span>
      <Countdown target={next.publishAt} now={now} />
    </div>
  )
}

export default function Home({ results, notices = [], formatDate }) {
  const { t, pick, num } = useT()
  const now = useNow(1000)
  const { data: people } = usePeople()
  const fmt = formatDate || pick
  const list = results || RESULTS // labels and links only, until the publish times load
  // Hero buttons: the next result to open (else the newest exam), and the newest admission.
  const upcoming = list.filter((r) => r.publishAt && new Date(r.publishAt).getTime() > now)
    .sort((a, b) => new Date(a.publishAt) - new Date(b.publishAt))
  const primary = upcoming.find((r) => r.kind === 'exam') || list.find((r) => r.kind === 'exam') || list[0]
  const secondary = list.find((r) => r !== primary && r.kind !== primary?.kind) || list.find((r) => r !== primary)
  // Tiles: the newest year's results plus anything still counting down; the rest are under All results.
  const newest = list.reduce((y, r) => (Number(r.year) > y ? Number(r.year) : y), 0)
  const tiles = list.filter((r) => Number(r.year) === newest || upcoming.includes(r))

  const stats = [
    SCHOOL.established && { icon: 'established', value: num(SCHOOL.established), label: t('statEst') },
    people && { icon: 'teachers', value: num(people.teachers?.length || 0), label: t('teachers'), href: '#teachers' },
    people && { icon: 'staff', value: num(people.staff?.length || 0), label: t('staff'), href: '#staff' },
    SCHOOL.eiin && { icon: 'school', value: num(SCHOOL.eiin), label: 'EIIN' },
  ].filter(Boolean)

  const explore = [
    { href: '#teachers', icon: 'teachers', title: t('teachers'), text: t('exploreTeachers') },
    { href: '#staff', icon: 'staff', title: t('staff'), text: t('exploreStaff') },
    { href: '#students', icon: 'students', title: t('students'), text: t('exploreStudents'), soon: true },
    { href: '#contact', icon: 'phone', title: t('contact'), text: t('exploreContact') },
  ]

  return (
    <div className="home">
      <section className="hero2">
        <img className="hero2-mark" src="./logo.png" alt="" aria-hidden />
        <div className="hero2-text">
          {(SCHOOL.established || SCHOOL.eiin) && (
            <p className="hero2-badge">
              {SCHOOL.established && t('estd', { year: num(SCHOOL.established) })}
              {SCHOOL.established && SCHOOL.eiin && ' · '}
              {SCHOOL.eiin && `EIIN ${num(SCHOOL.eiin)}`}
            </p>
          )}
          <h2>{pick(SCHOOL.name)}</h2>
          {SCHOOL.address && <p className="hero2-addr"><Icon name="location" /> {pick(SCHOOL.address)}</p>}
          <p className="hero2-intro">{t('heroIntro')}</p>
          <div className="hero2-cta">
            {primary && <a className="btn btn-light" href={`#${primary.id}`}>{pick(primary.label)} <Icon name="next" /></a>}
            {secondary && <a className="btn btn-ghost" href={`#${secondary.id}`}>{pick(secondary.label)}</a>}
          </div>
        </div>
        <div className="hero2-side">
          <img className="hero2-logo" src="./logo-192.png" alt={pick(SCHOOL.name)} width="150" height="150" />
          {results && <NextResult now={now} results={results} />}
        </div>
      </section>

      {stats.length > 0 && (
        <section className="stats" aria-label={t('atAGlance')}>
          {stats.map((s) => {
            const inner = (<><span className="stat-icon"><Icon name={s.icon} /></span><b>{s.value}</b><span>{s.label}</span></>)
            return s.href ? <a key={s.label} className="stat" href={s.href}>{inner}</a> : <div key={s.label} className="stat">{inner}</div>
          })}
        </section>
      )}

      <section>
        <div className="sec-head">
          <h2>{t('results')}</h2>
          <p className="muted">{t('resultsIntro')}</p>
        </div>
        <div className="r-tiles">
          {results ? tiles.map((r) => <ResultTile key={r.id} r={r} now={now} />) : <p className="muted">…</p>}
        </div>
        {results && results.length > tiles.length && (
          <p className="r-all"><a href="#results">{t('allResultsN', { n: num(results.length) })} <Icon name="next" /></a></p>
        )}
      </section>

      <div className="home-split">
        <section className="card notice-board">
          <div className="sec-head row">
            <h2><Icon name="notices" /> {t('notices')}</h2>
          </div>
          {notices.length === 0 ? <p className="muted">{t('noNotices')}</p> : (
            <ul className="notice-list">
              {notices.map((n, i) => (
                <li key={i}>
                  <span className="notice-date">{fmt(n.date)}</span>
                  <span>{pick(n.text)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        {SCHOOL.facebook && (
          <a className="fb-card" href={SCHOOL.facebook} target="_blank" rel="noopener noreferrer">
            <span className="fb-card-icon"><FbIcon /></span>
            <b>{t('fbCardTitle')}</b>
            <span>{t('followFb')}</span>
            <span className="fb-card-cta">facebook.com/{SCHOOL.facebook.replace(/^https?:\/\/(www\.)?facebook\.com\//, '').replace(/\/$/, '')} <Icon name="external" /></span>
          </a>
        )}
      </div>

      <section>
        <div className="sec-head">
          <h2>{t('explore')}</h2>
        </div>
        <div className="explore">
          {explore.map((e) => (
            <a key={e.href} className="ex-card" href={e.href}>
              <span className="ex-icon"><Icon name={e.icon} /></span>
              <b>{e.title}{e.soon && <span className="pill soon">{t('soon')}</span>}</b>
              <span className="muted small">{e.text}</span>
            </a>
          ))}
        </div>
      </section>

      <section>
        <div className="sec-head">
          <h2>{t('howTo')}</h2>
        </div>
        <ol className="steps">
          <li><span className="step-n">{num(1)}</span><span>{t('howTo1')}</span></li>
          {/* howTo2 contains <b> from our own strings table only */}
          <li><span className="step-n">{num(2)}</span><span dangerouslySetInnerHTML={{ __html: t('howTo2') }} /></li>
          <li><span className="step-n">{num(3)}</span><span>{t('howTo3')}</span></li>
        </ol>
      </section>
    </div>
  )
}
