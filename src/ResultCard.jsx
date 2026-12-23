import { useT, formatPhone } from './i18n.js'
import { SCHOOL } from './config.js'
import { statusKind } from './useResults.js'
import Icon from './Icon.jsx'
import './resultCard.css'

// One student's result (admission, or an exam without a full marks sheet), laid out as an
// official result slip: school header, student, merit, status, marks, then a verification note.
// The same layout prints on one page.

// Column names the website knows, in Bangla. Anything else is shown as written in the file.
const BN_LABELS = {
  class: 'শ্রেণি', roll: 'রোল', name: 'নাম', 'student name': 'শিক্ষার্থীর নাম', "father's name": 'পিতার নাম',
  "mother's name": 'মাতার নাম', group: 'বিভাগ', section: 'শাখা', bangla: 'বাংলা', english: 'ইংরেজি',
  mathematics: 'গণিত', math: 'গণিত', maths: 'গণিত', science: 'বিজ্ঞান', religion: 'ধর্ম', ict: 'আইসিটি',
  'general knowledge': 'সাধারণ জ্ঞান', gk: 'সাধারণ জ্ঞান', 'total marks': 'মোট নম্বর', total: 'মোট',
  'merit position': 'মেধাক্রম', merit: 'মেধাক্রম', status: 'অবস্থা', result: 'ফলাফল', remarks: 'মন্তব্য',
  'percentage (%)': 'শতকরা (%)', percentage: 'শতকরা', gpa: 'জিপিএ', grade: 'গ্রেড',
}

// Score-like columns shown under the subjects, highlighted (total, percentage, GPA, grade)
const SUMMARY_RE = /(total|মোট|percent|%|gpa|grade|গ্রেড|জিপিএ)/i
const isNumber = (v) => /^\s*\d+(\.\d+)?\s*$/.test(String(v ?? ''))

const STATUS = {
  ok: { icon: 'trophy', title: 'congrats' },
  wait: { icon: 'waiting', title: 'waiting' },
  bad: { icon: 'info', title: 'result' },
  neutral: { icon: 'file', title: 'result' },
}

export default function ResultCard({ row, columns, cols, classCol, outOf, title, subtitle, updated }) {
  const { t, num, pick, lang } = useT()
  const label = (c) => (lang === 'bn' && BN_LABELS[c.trim().toLowerCase()]) || c
  const val = (v) => (isNumber(v) ? num(String(v).trim()) : v)

  const status = cols.status ? row[cols.status] : ''
  const kind = statusKind(status)
  const merit = cols.merit ? row[cols.merit] : ''
  const used = new Set([cols.key, cols.name, cols.status, cols.merit, classCol].filter(Boolean))
  const rest = columns.filter((c) => !used.has(c) && row[c] !== undefined && row[c] !== '')
  // Numbers are marks (subjects first, then totals); text columns are details (father's name, group…).
  const subjects = rest.filter((c) => isNumber(row[c]) && !SUMMARY_RE.test(c))
  const totals = rest.filter((c) => SUMMARY_RE.test(c))
  const details = rest.filter((c) => !subjects.includes(c) && !totals.includes(c))

  return (
    <article className={`slip ${kind}`} aria-live="polite">
      <header className="slip-head">
        <img className="slip-logo" src="./logo.png" alt="" />
        <div className="slip-school">
          <p className="slip-school-name">{pick(SCHOOL.name)}</p>
          {SCHOOL.address && <p className="slip-addr">{pick(SCHOOL.address)}</p>}
        </div>
        <div className="slip-title">
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </header>

      <section className="slip-student">
        <div className="slip-who">
          <p className="slip-k">{label(cols.name || 'Name')}</p>
          {cols.name && <h3 className="slip-name">{row[cols.name]}</h3>}
          <div className="slip-ids">
            {classCol && row[classCol] && <span><small>{label(classCol)}</small> {val(row[classCol])}</span>}
            {cols.key && <span><small>{label(cols.key)}</small> {val(row[cols.key])}</span>}
          </div>
        </div>
        {merit && (
          <div className="slip-merit" aria-label={`${label(cols.merit)}: ${merit}`}>
            <small>{label(cols.merit)}</small>
            <strong>{val(merit)}</strong>
            {outOf > 1 && isNumber(merit) && <small>{t('ofN', { n: num(outOf) })}</small>}
          </div>
        )}
      </section>

      {status && (
        <div className={`slip-status ${kind}`} role="status">
          <Icon name={STATUS[kind].icon} />
          <div>
            <strong>{status}</strong>
            {(kind === 'ok' || kind === 'wait') && <span>{t(STATUS[kind].title)}</span>}
          </div>
        </div>
      )}

      {(subjects.length > 0 || totals.length > 0) && (
        <section className="slip-sec">
          <h4>{subjects.length ? t('subjectMarks') : t('summary')}</h4>
          <table className="slip-marks">
            {subjects.length > 0 && (
              <thead><tr><th scope="col">{t('subject')}</th><th scope="col">{t('marksObtained')}</th></tr></thead>
            )}
            <tbody>
              {subjects.map((c) => (
                <tr key={c}><th scope="row">{label(c)}</th><td>{val(row[c])}</td></tr>
              ))}
              {totals.map((c) => (
                <tr key={c} className="total"><th scope="row">{label(c)}</th><td>{val(row[c])}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {details.length > 0 && (
        <section className="slip-sec">
          <h4>{t('details')}</h4>
          <dl className="slip-details">
            {details.map((c) => (
              <div key={c}><dt>{label(c)}</dt><dd>{val(row[c])}</dd></div>
            ))}
          </dl>
        </section>
      )}

      <footer className="slip-foot">
        {updated && <span>{t('lastUpdated', { v: updated })}</span>}
        <span>{SCHOOL.contact ? t('slipNote', { phone: num(formatPhone(SCHOOL.contact)) }) : t('slipNoteNoPhone')}</span>
      </footer>
    </article>
  )
}
