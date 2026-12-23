// ---- Edit this file to change the site's text. No other code changes needed. ----
// Text can be a plain string, or { en: '...', bn: '...' } for both languages.

export const SCHOOL = {
  name: { en: 'Mojlishpur High School', bn: 'মজলিশপুর উচ্চ বিদ্যালয়' },
  tagline: { en: 'Official Results Portal', bn: 'অফিসিয়াল ফলাফল পোর্টাল' },
  // Fill these in (leave '' to hide):
  address: { en: 'Mojlishpur, Kendua, Netrokona', bn: 'মজলিশপুর, কেন্দুয়া, নেত্রকোণা' },
  eiin: '',
  phone: '',
  // Admin contact: shown in the footer, the "not found" message and the admin sign-in page.
  contact: '+8801303094716',
  facebook: 'https://www.facebook.com/mhs113031/',
}

// Where the admin panel saves results (GitHub repo that hosts this site).
export const GITHUB = {
  owner: 'mhs-113031',
  repo: 'mhs-113031.github.io',
  branch: 'main',
}

// One entry per result page. `publishAt` drives the countdown and the
// automatic check at publish time. Use null if the time isn't fixed yet.
// The page goes live when public/results/<id>.json exists.
export const RESULTS = [
  {
    id: 'admission',
    icon: '🎓',
    label: { en: 'Admission Result', bn: 'ভর্তির ফলাফল' },
    navLabel: { en: 'Admission', bn: 'ভর্তি' }, // shorter menu text on phones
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
    icon: '📝',
    label: { en: 'Exam Result', bn: 'পরীক্ষার ফলাফল' },
    navLabel: { en: 'Exam', bn: 'পরীক্ষা' },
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
const JUNIOR_PASS = [[100, 23, 10], [50, 17], [25, 8]]
// Class 9, as the sheets were graded: subjects with a practical (physics, chemistry, biology,
// higher math, agriculture) pass at 17/8; English (written only) at 33 per paper; ICT at 8.
// An optional 4th value labels rows that share a full mark.
const CLASS9_PASS = [[100, 23, 10], [100, 17, 8, 'ব্যবহারিকসহ'], [100, 33, null, 'ইংরেজি'], [25, 8]]
export const PASS_MARKS = { 6: JUNIOR_PASS, 7: JUNIOR_PASS, 8: JUNIOR_PASS, 9: CLASS9_PASS }

// ---- People pages (menu: People ▾ → Students / Teachers / Staff) ----
// Routes: #students (under construction), #teachers, #staff
export const PEOPLE = [
  { id: 'students', icon: '🎓' },
  { id: 'teachers', icon: '👩‍🏫' },
  { id: 'staff', icon: '🧑‍💼' },
]

// PUBLIC lists: shown to everyone. Only name, designation and subject here.
// Never add phone numbers, birth dates or other private details to this file: the repo
// and the built site are public. Those live in private/people/staff-private.json and are
// opened in the admin panel (Teachers & Staff) from your computer only.
// Optional fields: subject ({ en, bn }), photo (a file in public/, e.g. './people/01.jpg').
// Source: "Teacher and Staff With Number.pdf" (16-06-2026), in the same order.
const ROLE = {
  head: { en: 'Head Teacher', bn: 'প্রধান শিক্ষক' },
  asstHead: { en: 'Assistant Head Teacher', bn: 'সহকারী প্রধান শিক্ষক' },
  asst: { en: 'Assistant Teacher', bn: 'সহকারী শিক্ষক' },
}
export const TEACHERS = [
  { name: 'রতন চন্দ্র দেবনাথ', role: ROLE.head },
  { name: 'মোঃ মিজানুর রহমান', role: ROLE.asstHead },
  { name: 'আজিজুল ইসলাম', role: ROLE.asst },
  { name: 'মোঃ হুমায়ুন কবীর', role: ROLE.asst },
  { name: 'মোঃ আনিছুল হক খান', role: ROLE.asst },
  { name: 'মোঃ মোতাহার হোসেন', role: ROLE.asst },
  { name: 'সুমন্তলাল ভট্টাচার্য', role: ROLE.asst },
  { name: 'মোঃ গোলাম মোস্তফা', role: ROLE.asst },
  { name: 'রেখা আক্তার', role: ROLE.asst },
  { name: 'মোঃ নাসির উদ্দিন ভূঞা', role: ROLE.asst },
  { name: 'আব্দুল মতিন', role: ROLE.asst },
  { name: 'মোহাম্মদ শহিদুল ইসলাম', role: ROLE.asst },
  { name: 'রওজাতুর রহমান অয়ন', role: ROLE.asst, subject: { en: 'ICT', bn: 'আইসিটি' } },
]
export const STAFF = [
  { name: 'লাভলী আক্তার', role: { en: 'Office Assistant', bn: 'অফিস সহকারী' } },
  { name: 'শেখ রিয়াদ', role: { en: 'Security Guard', bn: 'নিরাপত্তাকর্মী' } },
  { name: 'দিদারুল আলম', role: { en: 'Office Helper', bn: 'অফিস সহায়ক' } },
  { name: 'স্মৃতি রানী দাস', role: { en: 'Attendant (Aya)', bn: 'আয়া' } },
  { name: 'সাবেকুন্নেহার', role: { en: 'Cleaner', bn: 'পরিচ্ছন্নতাকর্মী' } },
]
