// What a result file (CSV) should look like, the templates, and a check after import.
// Admin only: the public pages read the stored column names (useResults.js, ResultSheet.jsx),
// so imported headers are mapped to those exact names here and nothing public changes.
import {
  findKeyColumn, findNameColumn, findStatusColumn, findClassColumn, findMeritColumn, statusKind, hasMarksSheet,
} from '../useResults.js'

// Admission: one row per applicant.
export const ADMISSION_COLUMNS = ['Roll', 'Name', 'Class', 'Merit Position', 'Status']
// Exam, simple: totals only (quiz, surprise test). Students see a summary, no printable card.
export const SIMPLE_EXAM_COLUMNS = ['Class', 'Roll', 'Student Name', 'Group', 'Total Marks', 'Percentage (%)', 'Merit Position', 'Result']
// Exam, full marks sheet: exactly the columns of the 2026 annual exam. These give the printable result card.
export const FULL_EXAM_COLUMNS = ["Class", "Roll", "Student Name", "Father's Name", "Group", "Result", "Merit Position", "Total Marks", "Percentage (%)", "Number of Fail", "Bangla 1st Written", "Bangla 1st MCQ", "Bangla 1st Total", "Bangla 2nd Written", "Bangla 2nd MCQ", "Bangla 2nd Total", "Bangla Total", "Bangla Result", "English 1st", "English 2nd", "English Total", "English Result", "Math Written", "Math MCQ", "Math Total", "Math Result", "Science Written", "Science MCQ", "Science Total", "Science Result", "BGS Written", "BGS MCQ", "BGS Total", "BGS Result", "Religion Written", "Religion MCQ", "Religion Total", "Religion Result", "ICT Written", "ICT MCQ", "ICT Total", "ICT Result", "Agriculture", "Agriculture Result", "1st+2nd Total Written", "1st+2nd Total MCQ", "Science/BGS Written", "Science/BGS MCQ", "Science/BGS Total", "Science/BGS Result", "Civics/Bio Written", "Civics/Bio MCQ", "Biology Practical", "Civics/Bio Total", "Civics/Bio Result", "History/Physics Written", "History/Physics MCQ", "Physics Practical", "History/Physics Total", "History/Physics Result", "Geography/Chem Written", "Geography/Chem MCQ", "Chemistry Practical", "Geography/Chem Total", "Geography/Chem Result", "Agri/Higher Math Written", "Agri/Higher Math MCQ", "Agri/Higher Math Practical", "Agri/Higher Math Total", "Agri/Higher Math Result"]

export const EXAMPLE_MARK = 'EXAMPLE'
const ex = (n) => `${EXAMPLE_MARK} ${n} (delete this row)`
export const TEMPLATES = {
  admission: {
    file: 'admission-template.csv', columns: ADMISSION_COLUMNS,
    rows: [
      { Roll: '1001', Name: ex(1), Class: '6', 'Merit Position': '1', Status: 'Selected' },
      { Roll: '1002', Name: ex(2), Class: '6', 'Merit Position': '1', Status: 'Waiting' },
      { Roll: '1003', Name: ex(3), Class: '6', 'Merit Position': '', Status: 'Not selected' },
    ],
  },
  simple: {
    file: 'exam-simple-template.csv', columns: SIMPLE_EXAM_COLUMNS,
    rows: [
      { Class: '6', Roll: '1', 'Student Name': ex(1), Group: '', 'Total Marks': '542', 'Percentage (%)': '69.94', 'Merit Position': '1', Result: 'Pass' },
      { Class: '6', Roll: '2', 'Student Name': ex(2), Group: '', 'Total Marks': '392', 'Percentage (%)': '50.58', 'Merit Position': '2', Result: 'Fail' },
    ],
  },
  full: { file: 'exam-full-marks-template.csv', columns: FULL_EXAM_COLUMNS, rows: [] },
}

// The column guide shown in the editor: [column, required?, what it does, allowed values / example]
export function guideRows(kind) {
  if (kind === 'admission') {
    return [
      ['Roll', true, 'Admission roll number. Students search with it.', '1001'],
      ['Name', false, 'Applicant\'s name, shown on their result.', 'মোঃ রাকিব হাসান'],
      ['Class', false, 'Class they applied for. With more than one class, students pick the class first.', '6'],
      ['Merit Position', false, 'Merit or waiting-list number.', '12'],
      ['Status', true, 'Write exactly Selected, Waiting or Not selected (in English).', 'Selected'],
    ]
  }
  return [
    ['Class', true, 'Class number. Students pick their class, then type their roll.', '6'],
    ['Roll', true, 'Roll number in that class. Class + Roll must be unique.', '12'],
    ['Student Name', true, 'Student\'s name.', 'নাদিয়া সুলতানা'],
    ['Result', true, 'Pass or Fail, or পাস / ফেল. The first column named "Result" is the final result.', 'Pass'],
    ['Merit Position', false, 'Position in the class. The class list is sorted by it.', '1'],
    ['Total Marks', false, 'Total marks.', '542'],
    ['Percentage (%)', false, 'Percentage of total marks.', '69.94'],
    ['Group', false, 'Class 9–10: বিজ্ঞান or মানবিক. Decides which subjects the card shows.', 'বিজ্ঞান'],
    ['Subject marks', false, 'For the printable result card: Bangla 1st Written, Bangla 1st MCQ, … Math Total, Math Result, … Use the full marks sheet template; the names must match exactly.', '78'],
  ]
}

// Bangla and common variant headers -> the names the website reads.
const HEADER_MAP = [
  [/^(রোল|রোল নং|রোল নম্বর|রোল নাম্বার|roll ?no\.?|roll number|roll no)$/i, 'Roll'],
  [/^(শ্রেণি|শ্রেণী|class name|cls)$/i, 'Class'],
  [/^(মেধাক্রম|মেধা ক্রম|মেধাস্থান|মেধা স্থান|merit|merit no\.?|merit position no\.?|position)$/i, 'Merit Position'],
  [/^(পিতার নাম|father name|fathers name)$/i, "Father's Name"],
  [/^(বিভাগ|গ্রুপ|group name)$/i, 'Group'],
  [/^(মোট নম্বর|মোট|total|total mark|grand total)$/i, 'Total Marks'],
  [/^(শতকরা|শতকরা হার|percentage|percent|%)$/i, 'Percentage (%)'],
]
const NAME_RE = /^(নাম|শিক্ষার্থীর নাম|ছাত্র\/ছাত্রীর নাম|ছাত্র-ছাত্রীর নাম|পরীক্ষার্থীর নাম|student'?s? name|name of student|name)$/i
const RESULT_RE = /^(ফলাফল|result|final result)$/i
const STATUS_RE = /^(অবস্থা|স্ট্যাটাস|status|ফলাফল)$/i

// -> { columns, rows, renamed: [[from, to]] }. A header is only renamed when its target isn't already there.
export function normalizeTable({ columns, rows }, kind) {
  const target = (c) => {
    const h = c.trim()
    for (const [re, to] of HEADER_MAP) if (re.test(h)) return to
    if (NAME_RE.test(h)) return kind === 'admission' ? 'Name' : 'Student Name'
    if (kind === 'admission' ? STATUS_RE.test(h) : RESULT_RE.test(h)) return kind === 'admission' ? 'Status' : 'Result'
    return h
  }
  const renamed = []
  const out = columns.map((c) => {
    const t = target(c)
    if (t !== c && !columns.includes(t) && !renamed.some(([, x]) => x === t)) { renamed.push([c, t]); return t }
    return c
  })
  if (!renamed.length) return { columns, rows, renamed }
  const map = Object.fromEntries(columns.map((c, i) => [c, out[i]]))
  return { columns: out, rows: rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [map[k] ?? k, v]))), renamed }
}

// What the website will read from this file, and what to fix.
// -> { roles: [[label, column | null]], problems: [{ level: 'bad' | 'warn' | 'info', text }], card, blocking }
export function checkFormat(columns, rows, kind) {
  const problems = []
  const bad = (text) => problems.push({ level: 'bad', text })
  const warn = (text) => problems.push({ level: 'warn', text })
  const info = (text) => problems.push({ level: 'info', text })
  if (!columns.length) return { roles: [], problems, card: false, blocking: false }

  const key = columns.find((c) => /roll/i.test(c)) ? findKeyColumn(columns) : null
  const name = findNameColumn(columns)
  const status = findStatusColumn(columns)
  const cls = findClassColumn(columns)
  const merit = findMeritColumn(columns)
  const statusLabel = kind === 'admission' ? 'Status' : 'Result'

  if (!key) bad(`No "Roll" column. Students search by roll number, so the website would use “${findKeyColumn(columns)}” instead. Name the roll column "Roll".`)
  if (!name) warn('No name column. Add a column called "' + (kind === 'admission' ? 'Name' : 'Student Name') + '" so students can see their name.')
  else if (/(father|mother|guardian|পিতা|মাতা|অভিভাবক)/i.test(name)) warn(`The website would show “${name}” as the student's name. Put the student's name column before it, or call it "Student Name".`)
  if (!status) warn(`No "${statusLabel}" column, so students won't see ${kind === 'admission' ? 'whether they were selected' : 'Pass or Fail'}.`)
  else if (!/^(result|status|remarks?)$/i.test(status.trim())) warn(`The website reads “${status}” as the ${statusLabel.toLowerCase()}. Put a column called "${statusLabel}" before it.`)
  if (status) {
    const odd = [...new Set(rows.map((r) => String(r[status] ?? '').trim()).filter((v) => v && statusKind(v) === 'neutral' && !/অপেক্ষ/.test(v)))]
    if (odd.length) warn(`Unknown ${statusLabel.toLowerCase()} value${odd.length > 1 ? 's' : ''}: ${odd.slice(0, 6).map((v) => `“${v}”`).join(', ')}. Use ${kind === 'admission' ? 'Selected, Waiting or Not selected' : 'Pass or Fail (পাস / ফেল)'}; these show without a colour.`)
    // Words that contain "selected" / "passed" but mean the opposite would show as good results.
    const wrong = [...new Set(rows.map((r) => String(r[status] ?? '').trim()).filter((v) => /(অনির্বাচিত|নির্বাচিত\s*(হয়নি|হয় নি|না)|অনুত্তীর্ণ)/.test(v)))]
    if (wrong.length) bad(`“${wrong[0]}” would show as ${kind === 'admission' ? 'Selected' : 'Pass'}. Write "${kind === 'admission' ? 'Not selected' : 'Fail'}" instead.`)
    const waitBn = rows.some((r) => /অপেক্ষ/.test(String(r[status] ?? '')))
    if (waitBn) warn('“অপেক্ষমাণ” is not recognised as the waiting list. Write "Waiting" so it shows in the waiting colour.')
  }
  if (!cls) {
    const near = columns.find((c) => /(class|শ্রেণ)/i.test(c))
    if (near) warn(`“${near}” is not used as the class. Name it exactly "Class".`)
    else if (kind !== 'admission') warn('No "Class" column: every student is in one list, so roll numbers must be unique across the whole file.')
  }
  if (merit && /serial/i.test(merit)) warn(`“${merit}” would be shown as the merit position. Rename it, or add a "Merit Position" column before it.`)
  if (rows.some((r) => Object.values(r).some((v) => String(v).includes(EXAMPLE_MARK)))) bad('The example rows from the template are still in the file. Delete them before publishing.')

  const card = kind !== 'admission' && hasMarksSheet(columns)
  if (kind !== 'admission') {
    if (!card) info('No subject marks: students see a summary of their result, not the printable result card. For the card, use the full marks sheet template.')
    else {
      const missing = FULL_EXAM_COLUMNS.filter((c) => /(written|mcq|total|result|practical|1st|2nd|agriculture)/i.test(c) && !columns.includes(c))
      if (missing.length) warn(`${missing.length} subject column${missing.length > 1 ? 's are' : ' is'} missing, so ${missing.length > 1 ? 'they show' : 'it shows'} blank on the result card: ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? '…' : ''}.`)
    }
  }
  return {
    roles: [['Roll', key], ['Name', name], [statusLabel, status], ['Class', cls], ['Merit', merit]],
    problems, card, blocking: problems.some((p) => p.level === 'bad'),
  }
}
