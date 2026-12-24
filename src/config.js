// ---- Defaults for the site's text. School details, contacts and publish times are
// normally changed in the admin panel (Settings), which overrides these values. ----
// Text can be a plain string, or { en: '...', bn: '...' } for both languages.

export const SCHOOL = {
  name: { en: 'Mojlishpur High School', bn: 'মজলিশপুর উচ্চ বিদ্যালয়' },
  tagline: { en: 'Official Results Portal', bn: 'অফিসিয়াল ফলাফল পোর্টাল' },
  // Fill these in (leave '' to hide):
  address: { en: 'Mojlishpur, Kendua, Netrokona', bn: 'মজলিশপুর, কেন্দুয়া, নেত্রকোণা' },
  eiin: '113031',
  established: '1963', // from the school's letterhead (01-04-1963)
  // Also from the letterhead; shown on the Contact page.
  postOffice: { en: 'Mojlishpur', bn: 'মজলিশপুর' },
  schoolCode: '8304',
  centreCode: '284',
  phone: '',
  // Admin contact: shown in the footer, the "not found" message and the admin sign-in page.
  contact: '+8801303094716',
  email: 'mhs113031@gmail.com',
  facebook: 'https://www.facebook.com/mhs113031/',
}

// Where the admin panel saves results (GitHub repo that hosts this site).
export const GITHUB = {
  owner: 'mhs-113031',
  repo: 'mhs-113031.github.io',
  branch: 'main',
}

// Visit counter and "online now" in the footer (visitors.js): the Firebase Realtime Database
// address, e.g. 'https://<project>-default-rtdb.asia-southeast1.firebasedatabase.app' (no slash
// at the end). It is public, not a secret. Leave '' to turn the counter off.
export const VISITORS_DB = 'https://mhs-arbs23-default-rtdb.asia-southeast1.firebasedatabase.app'

// Student accounts and the blog (src/community/): the same Firebase project's Web API key
// (Firebase console → Project settings → General → Your apps → Web app → apiKey). It is public,
// not a secret: the database security rules (database.rules.json) decide who can read and write.
// Leave '' to turn accounts and the blog off (their pages then say "not open yet").
export const FIREBASE = {
  apiKey: 'AIzaSyA2yHcx0-_ynaMHmrVDVlbzdIM_CpSuwhs',
  db: VISITORS_DB,
}

// The 2026 result pages, used only until the admin panel saves the result list
// (public/results/catalog.json, see results.js), which then lists every result year by year.
// Their publish times come from public/settings.json until then.
export const RESULTS = [
  {
    id: 'admission',
    icon: 'admission',
    label: { en: 'Admission Result', bn: 'ভর্তির ফলাফল' },
    // Place in the "Results ▾" menu: groups first, then this page's own label.
    menu: [{ en: 'Admission', bn: 'ভর্তি' }],
    title: { en: 'Admission Result', bn: 'ভর্তি পরীক্ষার ফলাফল' },
    description: {
      en: 'Check whether you have been selected for admission.',
      bn: 'ভর্তির জন্য নির্বাচিত হয়েছেন কিনা দেখুন।',
    },
    publishAt: '2026-12-24T12:00:00+06:00',
    pendingText: {
      en: 'The admission result will be published on 24 December 2026 at 12:00 PM (Bangladesh time).',
      bn: 'ভর্তির ফলাফল ২৪ ডিসেম্বর ২০২৬, দুপুর ১২:০০টায় প্রকাশিত হবে।',
    },
  },
  {
    id: 'exam',
    icon: 'exam',
    label: { en: 'Exam Result', bn: 'পরীক্ষার ফলাফল' },
    menu: [{ en: 'Exam', bn: 'পরীক্ষা' }, { en: '2026', bn: '২০২৬' }, { en: 'Final', bn: 'বার্ষিক' }],
    title: { en: 'Final Exam Result', bn: 'বার্ষিক পরীক্ষার ফলাফল' },
    description: {
      en: 'Check your final examination result.',
      bn: 'বার্ষিক পরীক্ষার ফলাফল দেখুন।',
    },
    publishAt: '2026-12-24T12:00:00+06:00',
    // Printable result card (shown for each student's details).
    card: {
      examTitle: 'বার্ষিক পরীক্ষা-২০২৬',
      publishedOn: '২৪ ডিসেম্বর, ২০২৬',
    },
    pendingText: {
      en: 'The final exam result will be published soon. Please check back later.',
      bn: 'বার্ষিক পরীক্ষার ফলাফল শীঘ্রই প্রকাশিত হবে। পরে আবার দেখুন।',
    },
  },
]

// Notices shown on the home page (newest first).
export const NOTICES = [
  {
    date: { en: '24 December 2026', bn: '২৪ ডিসেম্বর ২০২৬' },
    text: {
      en: 'Admission result will be published at 12:00 PM on this website.',
      bn: 'ভর্তির ফলাফল দুপুর ১২:০০টায় এই ওয়েবসাইটে প্রকাশিত হবে।',
    },
  },
]

// ---- Result card: full marks per subject, by class ----
// Keys: bangla1, bangla2, english1, english2, math, religion, ict, bgs, science,
// agriculture, physics, chemistry, biology, higherMath, history, geography, civics.
// Class 6 is taken from the school's result card; 7 and 8 have the same subjects.
// Leave a subject out (or a class out) to show the cell blank.
const JUNIOR_FULL = {
  bangla1: 100, bangla2: 50, english1: 100, english2: 50, math: 100, religion: 100,
  ict: 25, bgs: 100, science: 100, agriculture: 50,
}
// Class 9 (from the result sheet's subject table, total 1125). Group subjects share one entry
// per pair: Science/BGS, History/Physics, Geography/Chemistry, Civics/Biology, Agriculture/Higher Math.
const CLASS9_FULL = {
  bangla1: 100, bangla2: 100, english1: 100, english2: 100, math: 100, religion: 100, ict: 25,
  science: 100, bgs: 100, history: 100, physics: 100, geography: 100, chemistry: 100,
  civics: 100, biology: 100, agriculture: 100, higherMath: 100,
}
export const FULL_MARKS = {
  6: JUNIOR_FULL,
  7: JUNIOR_FULL,
  8: JUNIOR_FULL,
  9: CLASS9_FULL,
}

// Pass marks legend in the card's top-right corner: [full, written pass, MCQ pass]
// (two values, or null MCQ = one combined pass mark). Classes without an entry hide the legend.
// Classes 6-8, as the sheets were graded: pass on the subject total. Bangla and English
// are passed on both papers together (150 -> 50), so paper 1 alone may be under 33.
const JUNIOR_PASS = [[150, 50, null, 'বাংলা, ইংরেজি'], [100, 33], [50, 17, null, 'কৃষিশিক্ষা'], [25, 8]]
// Class 9, as the sheets were graded: subjects with a practical (physics, chemistry, biology,
// higher math, agriculture) pass at 17/8; English (written only) at 33 per paper; ICT at 8.
// An optional 4th value labels rows that share a full mark.
const CLASS9_PASS = [[100, 23, 10], [100, 17, 8, 'ব্যবহারিকসহ'], [100, 33, null, 'ইংরেজি'], [25, 8]]
export const PASS_MARKS = { 6: JUNIOR_PASS, 7: JUNIOR_PASS, 8: JUNIOR_PASS, 9: CLASS9_PASS }

// ---- People pages (menu: People ▾ → Students / Teachers / Staff) ----
// Routes: #students (under construction), #teachers, #staff
export const PEOPLE = [
  { id: 'students', icon: 'students' },
  { id: 'teachers', icon: 'teachers' },
  { id: 'staff', icon: 'staff' },
]

// The Teachers & Staff lists live in public/people/people.json and are edited in the
// admin panel (Teachers & Staff). Public details only: never add phone numbers or birth dates.
