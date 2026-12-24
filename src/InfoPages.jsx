// About Us, Terms of Use and Privacy pages (#about, #terms, #privacy).
// Their text comes from public/pages.json (admin panel: Pages), or the defaults in pages.js;
// school details come from SCHOOL (admin panel: Settings).
import { SCHOOL } from './config.js'
import { useT, formatPhone } from './i18n.js'
import Icon from './Icon.jsx'
import { usePagesFile, pageOf, parseBody, textOf } from './pages.js'

function PageHero({ icon, title, intro }) {
  return (
    <section className="c-hero info-hero">
      <span className="info-hero-icon" aria-hidden><Icon name={icon} /></span>
      <div>
        <h2>{title}</h2>
        {intro && <p>{intro}</p>}
      </div>
    </section>
  )
}

// The page's sections in the current language ({school} becomes the school's name).
function Sections({ page }) {
  const { pick, lang } = useT()
  const fill = (s) => s.replaceAll('{school}', pick(SCHOOL.name))
  const items = page.sections.filter((s) => textOf(s.h, lang) || textOf(s.body, lang))
  if (!items.length) return null
  return (
    <article className="card info-body">
      {items.map((s, i) => (
        <section key={i} className="info-sec">
          {textOf(s.h, lang) && <h3>{fill(textOf(s.h, lang))}</h3>}
          {parseBody(textOf(s.body, lang)).map((b, j) => (b.li
            ? <ul key={j}>{b.li.map((x, k) => <li key={k}>{fill(x)}</li>)}</ul>
            : <p key={j}>{fill(b.p)}</p>))}
        </section>
      ))}
    </article>
  )
}

const Loading = () => <section className="card" aria-busy="true"><div className="skeleton h" /><div className="skeleton" /><div className="skeleton short" /></section>

function ContactLine() {
  const { t, num, lang } = useT()
  return (
    <p className="info-contact">
      <Icon name="info" />
      <span>
        {lang === 'bn' ? 'প্রশ্ন বা সংশোধনের জন্য বিদ্যালয়ের সাথে যোগাযোগ করুন: ' : 'For questions or corrections, contact the school: '}
        {SCHOOL.contact && <a href={`tel:${SCHOOL.contact}`}>{num(formatPhone(SCHOOL.contact))}</a>}
        {SCHOOL.contact && SCHOOL.email && ' · '}
        {SCHOOL.email && <a href={`mailto:${SCHOOL.email}`}>{SCHOOL.email}</a>}
        {' · '}<a href="#contact">{t('contact')}</a>
      </span>
    </p>
  )
}

function Updated({ date }) {
  const { lang, locale } = useT()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return null
  const d = new Date(`${date}T00:00:00Z`).toLocaleDateString(locale, { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })
  return <p className="muted small info-updated">{lang === 'bn' ? 'সর্বশেষ হালনাগাদ: ' : 'Last updated: '}{d}</p>
}

/* ---------------- About Us ---------------- */

export function About() {
  const { t, pick, num, lang } = useT()
  const file = usePagesFile()
  const page = pageOf(file, 'about')
  const intro = textOf(page.intro, lang).replaceAll('{school}', pick(SCHOOL.name))
  const name = pick(SCHOOL.name)
  const address = SCHOOL.address ? pick(SCHOOL.address) : ''
  const facts = [
    SCHOOL.established && [t('statEst'), num(SCHOOL.established)],
    SCHOOL.eiin && ['EIIN', num(SCHOOL.eiin)],
    SCHOOL.schoolCode && [t('schoolCode'), num(SCHOOL.schoolCode)],
    SCHOOL.centreCode && [t('centreCode'), num(SCHOOL.centreCode)],
  ].filter(Boolean)
  const bn = lang === 'bn'
  const offers = [
    { icon: 'admission', h: bn ? 'ভর্তির ফলাফল' : 'Admission results', p: bn ? 'ভর্তি পরীক্ষার ফলাফল, মেধাস্থান ও বিষয়ভিত্তিক নম্বর।' : 'Admission test results with merit position and subject marks.', href: '#results' },
    { icon: 'exam', h: bn ? 'পরীক্ষার ফলাফল' : 'Exam results', p: bn ? 'শ্রেণি ও রোল দিয়ে নিজের ফলাফল এবং প্রিন্টযোগ্য রেজাল্ট কার্ড।' : 'Find a result by class and roll, with a printable result card.', href: '#results' },
    { icon: 'people', h: bn ? 'শিক্ষক ও কর্মচারী' : 'Teachers & staff', p: bn ? 'বিদ্যালয়ের শিক্ষক ও কর্মচারীদের পরিচিতি।' : 'The school’s teachers and staff.', href: '#teachers' },
    { icon: 'notices', h: bn ? 'নোটিশ' : 'Notices', p: bn ? 'বিদ্যালয়ের সাম্প্রতিক ঘোষণা, হোম পেজে।' : 'The school’s latest announcements, on the home page.', href: '#home' },
  ]
  return (
    <div className="info-page">
      <section className="c-hero">
        <img className="c-hero-logo" src="./logo-192.png" alt="" width="84" height="84" />
        <div>
          <h2>{t('about')}</h2>
          <p>{intro || (bn
            ? `${name}${address ? `, ${address}` : ''}${SCHOOL.established ? `। প্রতিষ্ঠিত ${num(SCHOOL.established)} সালে।` : '।'}`
            : `${name}${address ? `, ${address}` : ''}${SCHOOL.established ? `. Established in ${SCHOOL.established}.` : '.'}`)}</p>
        </div>
      </section>

      {facts.length > 0 && (
        <dl className="info-facts">
          {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
      )}

      {file ? <Sections page={page} /> : <Loading />}

      <div className="info-offers">
        {offers.map((o) => (
          <a key={o.h} className="info-offer" href={o.href}>
            <span className="info-offer-icon" aria-hidden><Icon name={o.icon} /></span>
            <b>{o.h}</b>
            <span className="muted">{o.p}</span>
          </a>
        ))}
      </div>

      <ContactLine />
    </div>
  )
}

/* ---------------- Terms of Use, Privacy ---------------- */

function TextPage({ id, icon }) {
  const { t, pick, lang } = useT()
  const file = usePagesFile()
  const page = pageOf(file, id)
  return (
    <div className="info-page">
      <PageHero icon={icon} title={t(id)} intro={file ? textOf(page.intro, lang).replaceAll('{school}', pick(SCHOOL.name)) : ''} />
      {file ? <><Sections page={page} /><Updated date={page.updated} /></> : <Loading />}
      <ContactLine />
    </div>
  )
}

export const Terms = () => <TextPage id="terms" icon="file" />
export const Privacy = () => <TextPage id="privacy" icon="lock" />
