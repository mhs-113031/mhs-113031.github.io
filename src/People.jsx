import { useT } from './i18n.js'
import { TEACHERS, STAFF } from './config.js'

function UnderConstruction({ title }) {
  const { t } = useT()
  return (
    <section className="card pending">
      <div className="pending-icon" aria-hidden>🚧</div>
      <h2>{title}</h2>
      <p className="lead">{t('underConstruction')}</p>
      <p className="muted small">{t('underConstructionNote')}</p>
    </section>
  )
}

const PLACEHOLDER = './people/placeholder.svg'

function PersonCard({ person, lead }) {
  const { pick } = useT()
  return (
    <li className={`person-card ${lead ? 'lead' : ''}`}>
      <div className="person-photo">
        <img src={person.photo || PLACEHOLDER} alt="" loading="lazy" width="200" height="200" />
      </div>
      <div className="person-body">
        <h3 lang="bn">{pick(person.name)}</h3>
        <p className="person-role">{pick(person.role)}</p>
        {person.subject && <span className="person-subject">{pick(person.subject)}</span>}
      </div>
    </li>
  )
}

function PersonList({ title, intro, people, leadFirst }) {
  const { t, num } = useT()
  return (
    <section className="people-page">
      <header className="people-head">
        <div>
          <h2>{title}</h2>
          <p className="muted">{intro}</p>
        </div>
        {people.length > 0 && <span className="pill">{t('peopleN', { n: num(people.length) })}</span>}
      </header>
      {people.length === 0 ? (
        <section className="card"><p className="muted">{t('listComingSoon')}</p></section>
      ) : (
        <ul className="people-grid">
          {people.map((p, i) => <PersonCard key={i} person={p} lead={leadFirst && i === 0} />)}
        </ul>
      )}
    </section>
  )
}

export default function People({ page }) {
  const { t } = useT()
  const title = t(page)
  if (page === 'students') return <UnderConstruction title={title} />
  const teachers = page === 'teachers'
  return <PersonList title={title} intro={t(teachers ? 'teachersIntro' : 'staffIntro')} people={teachers ? TEACHERS : STAFF} leadFirst={teachers} />
}
