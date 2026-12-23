// Printable result card ("রেজাল্ট কার্ড"), modelled on the school's paper card.
// Always in Bangla, like the official card.
import { SCHOOL, FULL_MARKS, PASS_MARKS } from './config.js'
import { toBnDigits } from './i18n.js'

const bn = (v) => (v === undefined || v === null || v === '' ? '' : toBnDigits(v))
const pickBn = (v) => (v && typeof v === 'object' ? v.bn ?? v.en : v)
const CLASS_BN = { 6: '৬ষ্ঠ', 7: '৭ম', 8: '৮ম', 9: '৯ম', 10: '১০ম' }

// Subject layout. Each group = one serial number; papers share the group total/result.
// w/m/p = written / MCQ / practical columns in the result file.
function layout(cls, group) {
  const sci = /বিজ্ঞান|science/i.test(group || '')
  const common = [
    { papers: [
      { key: 'bangla1', name: 'বাংলা ১ম পত্র', w: 'Bangla 1st Written', m: 'Bangla 1st MCQ' },
      { key: 'bangla2', name: 'বাংলা ২য় পত্র', w: 'Bangla 2nd Written', m: 'Bangla 2nd MCQ' },
    ], total: 'Bangla Total', result: 'Bangla Result' },
    { papers: [
      { key: 'english1', name: 'ইংরেজি ১ম পত্র', w: 'English 1st' },
      { key: 'english2', name: 'ইংরেজি ২য় পত্র', w: 'English 2nd' },
    ], total: 'English Total', result: 'English Result' },
    { papers: [{ key: 'math', name: 'গণিত', w: 'Math Written', m: 'Math MCQ' }], total: 'Math Total', result: 'Math Result' },
    { papers: [{ key: 'religion', name: 'ধর্ম ও নৈতিক শিক্ষা', w: 'Religion Written', m: 'Religion MCQ' }], total: 'Religion Total', result: 'Religion Result' },
    { papers: [{ key: 'ict', name: 'তথ্য ও যোগাযোগ প্রযুক্তি', w: 'ICT Written', m: 'ICT MCQ' }], total: 'ICT Total', result: 'ICT Result' },
  ]
  if (String(cls) !== '9') {
    return [
      ...common,
      { papers: [{ key: 'bgs', name: 'বাংলাদেশ ও বিশ্বপরিচয়', w: 'BGS Written', m: 'BGS MCQ' }], total: 'BGS Total', result: 'BGS Result' },
      { papers: [{ key: 'science', name: 'বিজ্ঞান', w: 'Science Written', m: 'Science MCQ' }], total: 'Science Total', result: 'Science Result' },
      { papers: [{ key: 'agriculture', name: 'কৃষিশিক্ষা' }], total: 'Agriculture', result: 'Agriculture Result' },
    ]
  }
  // Class 9: the combined columns hold science- or humanities-group subjects.
  const g = (key, name, base, practical) => ({
    papers: [{ key, name, w: `${base} Written`, m: `${base} MCQ`, p: practical }],
    total: `${base} Total`, result: `${base} Result`,
  })
  return [
    ...common,
    sci ? g('bgs', 'বাংলাদেশ ও বিশ্বপরিচয়', 'Science/BGS') : g('science', 'বিজ্ঞান', 'Science/BGS'),
    sci ? g('physics', 'পদার্থবিজ্ঞান', 'History/Physics', 'Physics Practical') : g('history', 'বাংলাদেশের ইতিহাস ও বিশ্বসভ্যতা', 'History/Physics'),
    sci ? g('chemistry', 'রসায়ন', 'Geography/Chem', 'Chemistry Practical') : g('geography', 'ভূগোল ও পরিবেশ', 'Geography/Chem'),
    sci ? g('biology', 'জীববিজ্ঞান', 'Civics/Bio', 'Biology Practical') : g('civics', 'পৌরনীতি ও নাগরিকতা', 'Civics/Bio'),
    // One practical column serves both: higher math (science) or agriculture (humanities).
    sci ? g('higherMath', 'উচ্চতর গণিত', 'Agri/Higher Math', 'Agri/Higher Math Practical') : g('agriculture', 'কৃষিশিক্ষা', 'Agri/Higher Math', 'Agri/Higher Math Practical'),
  ]
}

const field = (row, re) => {
  const k = Object.keys(row).find((c) => re.test(c))
  return k ? row[k] : ''
}

export default function ResultSheet({ row, config }) {
  const cls = field(row, /^class$/i)
  const group = field(row, /^group$/i)
  const groups = layout(cls, group)
  const full = FULL_MARKS[cls] || {}
  const pass = PASS_MARKS[cls]
  const splitPass = pass?.some(([, , b]) => b != null)
  const hasPractical = groups.some((gr) => gr.papers.some((p) => p.p && row[p.p]))
  const pct = parseFloat(field(row, /percent/i))
  const dob = field(row, /(birth|dob)/i)
  const card = config.card || {}

  return (
    <article className="sheet" lang="bn">
      <div className="sheet-inner">
        <header className="sheet-head">
          <img className="sheet-logo" src="./logo.png" alt="" />
          <div className="sheet-title">
            <h2>{pickBn(SCHOOL.name)}</h2>
            {SCHOOL.address && <p className="sheet-addr">{pickBn(SCHOOL.address)}</p>}
            {card.examTitle && <p className="sheet-exam">{card.examTitle}</p>}
          </div>
        </header>

        <div className="sheet-badge-row">
          <span className="sheet-badge">রেজাল্ট কার্ড</span>
          {pass && (
            <table className="sheet-pass">
              <thead>
                {/* Written/MCQ columns only when some subject has separate pass marks */}
                {splitPass
                  ? <tr><th>মোট</th><th>রচনা. পাস</th><th>নৈর্ব্য. পাস</th></tr>
                  : <tr><th>মোট</th><th>পাস নম্বর</th></tr>}
              </thead>
              <tbody>
                {pass.map(([f, a, b, label], i) => (
                  <tr key={i}>
                    <td>{bn(f)}{label && <> ({label})</>}</td>
                    {b == null
                      ? <td colSpan={splitPass ? 2 : 1}>{bn(String(a).padStart(2, '0'))}</td>
                      : <><td>{bn(a)}</td><td>{bn(b)}</td></>}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="sheet-info">
          <dl>
            <div><dt>শিক্ষার্থীর নামঃ</dt><dd>{field(row, /student name|^name$/i)}</dd></div>
            <div><dt>পিতার নামঃ</dt><dd>{field(row, /father/i)}</dd></div>
            {dob && <div><dt>জন্ম তারিখঃ</dt><dd>{bn(dob)}</dd></div>}
            <div><dt>শ্রেণিঃ</dt><dd>{CLASS_BN[cls] || bn(cls)}</dd></div>
            {group && <div><dt>বিভাগঃ</dt><dd>{group}</dd></div>}
            <div><dt>রোল নংঃ</dt><dd>{bn(field(row, /roll/i))}</dd></div>
          </dl>
          <dl>
            <div><dt>প্রাপ্ত মোট নম্বরঃ</dt><dd>{bn(field(row, /total marks/i))}</dd></div>
            {!Number.isNaN(pct) && <div><dt>গড় নম্বরঃ</dt><dd>{bn(Math.round(pct))}</dd></div>}
            <div><dt>মেধাস্থানঃ</dt><dd>{bn(field(row, /merit/i)) || '—'}</dd></div>
            <div><dt>রেজাল্টঃ</dt><dd className={/ফেল|fail/i.test(field(row, /^result$/i)) ? 'fail' : ''}>{field(row, /^result$/i)}</dd></div>
          </dl>
        </div>

        <div className="sheet-table-wrap">
          <table className="sheet-table">
            <thead>
              <tr>
                <th rowSpan={2} className="c-no">ক্র.<br />নং</th>
                <th rowSpan={2} className="c-sub">বিষয়</th>
                <th rowSpan={2} className="c-full">পূর্ণ<br />নম্বর</th>
                <th colSpan={hasPractical ? 4 : 3}>প্রাপ্ত নম্বর</th>
                <th rowSpan={2} className="c-res">রেজাল্ট</th>
              </tr>
              <tr>
                <th><span className="long">রচনামূলক</span><span className="short">রচনা.</span></th>
                <th><span className="long">নৈর্ব্যক্তিক</span><span className="short">নৈর্ব্য.</span></th>
                {hasPractical && <th><span className="long">ব্যবহারিক</span><span className="short">ব্যব.</span></th>}
                <th>মোট</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((gr, gi) => {
                const serial = gi + 1
                const n = gr.papers.length
                const res = row[gr.result] || ''
                return gr.papers.map((p, i) => (
                  <tr key={p.key} className={i === n - 1 ? 'grp-end' : ''}>
                    {i === 0 && <td rowSpan={n} className="c-no">{bn(String(serial).padStart(2, '0'))}</td>}
                    <td className="c-sub">{p.name}</td>
                    <td className="c-full">{bn(full[p.key])}</td>
                    <td className="mark">{p.w ? bn(row[p.w]) : ''}</td>
                    <td className="mark">{p.m ? bn(row[p.m]) : ''}</td>
                    {hasPractical && <td className="mark">{p.p ? bn(row[p.p]) : ''}</td>}
                    {i === 0 && <td rowSpan={n} className="mark total">{bn(row[gr.total])}</td>}
                    {i === 0 && <td rowSpan={n} className={`c-res ${/ফেল|fail/i.test(res) ? 'fail' : ''}`}>{res}</td>}
                  </tr>
                ))
              })}
              <tr className="sheet-sum">
                <td colSpan={2} />
                <td colSpan={hasPractical ? 4 : 3} className="sum-label">প্রাপ্ত মোট নম্বর</td>
                <td className="mark total">{bn(field(row, /total marks/i))}</td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>

        {card.publishedOn && <p className="sheet-date">ফল প্রকাশের তারিখঃ {card.publishedOn}</p>}
      </div>
    </article>
  )
}
