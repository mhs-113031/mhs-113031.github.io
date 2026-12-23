import { useT } from './i18n.js'
import { usePeople, PLACEHOLDER_PHOTO } from './usePeople.js'
import Icon from './Icon.jsx'

function UnderConstruction({ title }) {
  const { t } = useT()
  return (
    <section className="card pending">
      <div className="pending-icon" aria-hidden><Icon name="construction" /></div>
      <h2>{title}</h2>
      <p className="lead">{t('underConstruction')}</p>
      <p className="muted small">{t('underConstructionNote')}</p>
    </section>
  )
}


function PersonCard({ person, lead }) {
  const { pick } = useT()
  return (
    <li className={`person-card ${lead ? 'lead' : ''}`}>
      <div className="person-photo">
        <img src={`./${person.photo || PLACEHOLDER_PHOTO}`} alt="" loading="lazy" width="200" height="200" />
      </div>
      <div className="person-body">
        <h3 lang={person.name?.en && pick(person.name) === person.name.en ? undefined : 'bn'}>{pick(person.name) || person.name?.bn}</h3>
        <p className="person-role">{pick(person.role)}</p>
        {person.subject && <span className="person-subject">{pick(person.subject)}</span>}
      </div>
    </li>
  )
}

function PersonList({ title, intro, people, leadFirst, loading }) {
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
      {loading ? (
        <section className="card"><p className="muted">…</p></section>
      ) : people.length === 0 ? (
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
  return <PeopleList page={page} title={title} />
}

function PeopleList({ page, title }) {
  const { t } = useT()
  const { status, data } = usePeople()
  const teachers = page === 'teachers'
  const people = (teachers ? data?.teachers : data?.staff) || []
  return <PersonList title={title} intro={t(teachers ? 'teachersIntro' : 'staffIntro')} people={people}
    leadFirst={teachers} loading={status === 'loading'} />
}
