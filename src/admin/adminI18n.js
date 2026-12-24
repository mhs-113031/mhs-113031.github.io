import { createContext, useContext } from 'react'

// Admin panel language (sidebar, top bar, dashboard). Remembered in this browser.
const STRINGS = {
  en: {
    adminPanel: 'Admin panel', dashboard: 'Dashboard', overview: 'Overview', results: 'Results', content: 'Content',
    system: 'System', people: 'Teachers & Staff', notices: 'Notices', pagesNav: 'Pages', galleryNav: 'Gallery', community: 'Community', studentsNav: 'Students', blogNav: 'Blog', reportsNav: 'Reports', settings: 'Settings', viewSite: 'View site',
    signOut: 'Sign out', signedInAs: 'Signed in as', menu: 'Menu', collapse: 'Collapse sidebar', expand: 'Expand sidebar',
    welcome: 'Welcome back', welcomeSub: 'Here is what is on the website right now.',
    live: 'Live', notUploaded: 'Not uploaded', students: '{n} students', opensAt: 'Opens {date}', openNow: 'Open now',
    noCountdown: 'No countdown', manage: 'Manage', teachers: 'Teachers', staff: 'Staff', activeNotices: 'Notices on home page',
    quickActions: 'Quick actions', qaUpload: 'Upload or edit a result', qaPublishTime: 'Change publish times',
    qaPerson: 'Add a teacher or staff', qaNotice: 'Post a notice', qaSite: 'Open the website',
    recent: 'Recent changes', recentSub: 'Latest saves to the website (newest first).', deploy: 'Website update',
    deployOk: 'Up to date', deployRunning: 'Updating…', deployFailed: 'Last update failed', loading: 'Loading…', feedEnd: 'That is everything.',
    couldNotLoad: 'Could not load', by: 'by', ago: '{t} ago', justNow: 'just now', lang: 'Language',
    editorsEnglish: 'Editing screens are in English.',
    allResultsNav: 'All results',
  },
  bn: {
    adminPanel: 'অ্যাডমিন প্যানেল', dashboard: 'ড্যাশবোর্ড', overview: 'সারসংক্ষেপ', results: 'ফলাফল', content: 'কনটেন্ট',
    system: 'সিস্টেম', people: 'শিক্ষক ও কর্মচারী', notices: 'নোটিশ', pagesNav: 'পেজ', galleryNav: 'গ্যালারি', community: 'কমিউনিটি', studentsNav: 'শিক্ষার্থী', blogNav: 'ব্লগ', reportsNav: 'রিপোর্ট', settings: 'সেটিংস', viewSite: 'ওয়েবসাইট দেখুন',
    signOut: 'সাইন আউট', signedInAs: 'সাইন ইন করেছেন', menu: 'মেনু', collapse: 'সাইডবার ছোট করুন', expand: 'সাইডবার বড় করুন',
    welcome: 'স্বাগতম', welcomeSub: 'ওয়েবসাইটে এখন যা আছে তার সারসংক্ষেপ।',
    live: 'চালু', notUploaded: 'আপলোড হয়নি', students: '{n} জন শিক্ষার্থী', opensAt: '{date} প্রকাশ', openNow: 'এখন উন্মুক্ত',
    noCountdown: 'কাউন্টডাউন নেই', manage: 'পরিচালনা', teachers: 'শিক্ষক', staff: 'কর্মচারী', activeNotices: 'হোম পেজের নোটিশ',
    quickActions: 'দ্রুত কাজ', qaUpload: 'ফলাফল আপলোড বা সম্পাদনা', qaPublishTime: 'প্রকাশের সময় বদলান',
    qaPerson: 'শিক্ষক বা কর্মচারী যোগ করুন', qaNotice: 'নোটিশ দিন', qaSite: 'ওয়েবসাইট খুলুন',
    recent: 'সাম্প্রতিক পরিবর্তন', recentSub: 'ওয়েবসাইটে সর্বশেষ সংরক্ষণ (নতুনগুলো আগে)।', deploy: 'ওয়েবসাইট আপডেট',
    deployOk: 'হালনাগাদ', deployRunning: 'আপডেট হচ্ছে…', deployFailed: 'শেষ আপডেট ব্যর্থ', loading: 'লোড হচ্ছে…', feedEnd: 'আর কিছু নেই।',
    couldNotLoad: 'লোড করা যায়নি', by: '—', ago: '{t} আগে', justNow: 'এইমাত্র', lang: 'ভাষা',
    editorsEnglish: 'সম্পাদনার পাতাগুলো ইংরেজিতে।',
    allResultsNav: 'সব ফলাফল',
  },
}

const BN = '০১২৩৪৫৬৭৮৯'
export function makeAdminT(lang) {
  const dict = STRINGS[lang] || STRINGS.en
  const num = (v) => (lang === 'bn' ? String(v).replace(/\d/g, (d) => BN[d]) : String(v))
  const t = (key, vars = {}) => (dict[key] ?? STRINGS.en[key] ?? key).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '')
  const pick = (v) => (v && typeof v === 'object' ? (v[lang] || v.en || v.bn) : v)
  return { lang, t, num, pick, locale: lang === 'bn' ? 'bn-BD' : 'en-GB' }
}

export const ADMIN_LANG_KEY = 'mhs-admin-lang'
export const initialAdminLang = () => {
  try { return localStorage.getItem(ADMIN_LANG_KEY) || 'en' } catch { return 'en' }
}
export const AdminLang = createContext(makeAdminT('en'))
export const useAdminT = () => useContext(AdminLang)
