import { createContext, useContext } from 'react'

export const LANGS = { en: 'English', bn: 'বাংলা' }

const STRINGS = {
  en: {
    home: 'Home',
    portalTitle: 'Results Portal',
    portalIntro: 'Check admission and examination results of {school} using your roll number.',
    published: 'Published',
    comingOn: 'Coming {date}',
    comingSoon: 'Coming soon',
    checkNow: 'Check now →',
    viewDetails: 'View details →',
    notices: 'Notices',
    howTo: 'How to check your result',
    howTo1: 'Open the result page (Admission or Exam).',
    howTo2: 'Type your roll number and press <b>Check Result</b>.',
    howTo3: 'Print it or share the link if you need to.',
    footerNote: 'For any correction, please contact the school office.',
    days: 'Days', hours: 'Hours', minutes: 'Minutes', seconds: 'Seconds',
    timerLabel: 'Time until publication',
    autoShow: 'This page will show the result automatically when it is published.',
    checking: 'Checking…',
    publishingShortly: 'Publishing shortly. This page checks automatically — no need to refresh.',
    loadError: 'Could not load the result. The website may be busy.',
    tryAgain: 'Try again',
    enterKey: 'Enter your {key} number',
    eg: 'e.g. {v}',
    checkResult: 'Check Result',
    selectClass: 'Select your class',
    classN: 'Class {n}',
    pickClassFirst: 'Please select your class first.',
    notFoundClass: 'No result found for Class {cls}, {key} “{roll}”.',
    pickClassList: 'Select a class to see its result list.',
    classList: 'Result list',
    view: 'View',
    backToList: 'Back to list',
    previewOn: 'Preview mode — only this browser sees the result. Everyone else sees the countdown until {date}.',
    previewOff: 'Turn off preview',
    close: 'Close',
    summary: 'Summary',
    subjectMarks: 'Subject-wise marks',
    fullResult: 'Full result',
    studentsN: '{n} students',
    clear: 'Clear',
    notFound: 'No result found for {key} “{roll}”.',
    notFoundHelp: 'Please check the number and try again. If you think this is a mistake, contact the school office.',
    congrats: 'Congratulations!',
    waiting: 'You are on the waiting list',
    waitingPos: 'Waiting list position: {n}',
    result: 'Result',
    print: 'Print',
    share: 'Share',
    copied: 'Link copied',
    fullList: 'Full list',
    filterPlaceholder: 'Search name or roll…',
    filterByStatus: 'Filter by status',
    all: 'All',
    noMatch: 'No matching entries.',
    showMore: 'Show more ({n} remaining)',
    lastUpdated: 'Last updated: {v}',
    language: 'Language',
    contact: 'Contact',
    allRights: 'All rights reserved',
    contactHelp: 'Contact: {phone}',
    facebook: 'Facebook page',
    menu: 'Menu',
    contactTitle: 'Contact us',
    people: 'People',
    students: 'Students',
    teachers: 'Teachers',
    staff: 'Staff',
    underConstruction: 'This page is under construction.',
    underConstructionNote: 'Student information will be added here soon. Please check back later.',
    listComingSoon: 'The list will be added soon.',
    peopleN: '{n} people',
    teachersIntro: 'Our teachers, in order of seniority.',
    staffIntro: 'Office and support staff of the school.',
    adminContact: 'Admin contact',
    address: 'Address',
    followFb: 'Follow our Facebook page for the latest notices',
  },
  bn: {
    home: 'হোম',
    portalTitle: 'ফলাফল পোর্টাল',
    portalIntro: 'রোল নম্বর দিয়ে {school}-এর ভর্তি ও পরীক্ষার ফলাফল দেখুন।',
    published: 'প্রকাশিত',
    comingOn: '{date} প্রকাশিত হবে',
    comingSoon: 'শীঘ্রই আসছে',
    checkNow: 'এখনই দেখুন →',
    viewDetails: 'বিস্তারিত দেখুন →',
    notices: 'নোটিশ',
    howTo: 'কীভাবে ফলাফল দেখবেন',
    howTo1: 'ফলাফলের পাতা খুলুন (ভর্তি অথবা পরীক্ষা)।',
    howTo2: 'আপনার রোল নম্বর লিখে <b>ফলাফল দেখুন</b> চাপুন।',
    howTo3: 'প্রয়োজনে প্রিন্ট করুন অথবা লিংক শেয়ার করুন।',
    footerNote: 'কোনো সংশোধনের জন্য অনুগ্রহ করে বিদ্যালয়ের অফিসে যোগাযোগ করুন।',
    days: 'দিন', hours: 'ঘণ্টা', minutes: 'মিনিট', seconds: 'সেকেন্ড',
    timerLabel: 'প্রকাশ হতে বাকি সময়',
    autoShow: 'ফলাফল প্রকাশিত হলে এই পাতায় নিজে থেকেই দেখা যাবে।',
    checking: 'যাচাই করা হচ্ছে…',
    publishingShortly: 'শীঘ্রই প্রকাশিত হবে। পাতাটি নিজে থেকেই যাচাই করছে — রিফ্রেশ করার দরকার নেই।',
    loadError: 'ফলাফল লোড করা যায়নি। ওয়েবসাইটে চাপ বেশি থাকতে পারে।',
    tryAgain: 'আবার চেষ্টা করুন',
    enterKey: 'আপনার {key} নম্বর লিখুন',
    eg: 'যেমন: {v}',
    checkResult: 'ফলাফল দেখুন',
    selectClass: 'আপনার শ্রেণি নির্বাচন করুন',
    classN: 'শ্রেণি {n}',
    pickClassFirst: 'অনুগ্রহ করে আগে শ্রেণি নির্বাচন করুন।',
    notFoundClass: 'শ্রেণি {cls}, {key} “{roll}”-এর কোনো ফলাফল পাওয়া যায়নি।',
    pickClassList: 'ফলাফলের তালিকা দেখতে একটি শ্রেণি নির্বাচন করুন।',
    classList: 'ফলাফলের তালিকা',
    view: 'দেখুন',
    backToList: 'তালিকায় ফিরুন',
    previewOn: 'প্রিভিউ মোড — শুধু এই ব্রাউজারে ফলাফল দেখা যাচ্ছে। অন্য সবাই {date} পর্যন্ত কাউন্টডাউন দেখবে।',
    previewOff: 'প্রিভিউ বন্ধ করুন',
    close: 'বন্ধ করুন',
    summary: 'সারসংক্ষেপ',
    subjectMarks: 'বিষয়ভিত্তিক নম্বর',
    fullResult: 'পূর্ণ ফলাফল',
    studentsN: '{n} জন শিক্ষার্থী',
    clear: 'মুছুন',
    notFound: '{key} “{roll}”-এর কোনো ফলাফল পাওয়া যায়নি।',
    notFoundHelp: 'নম্বরটি যাচাই করে আবার চেষ্টা করুন। ভুল মনে হলে বিদ্যালয়ের অফিসে যোগাযোগ করুন।',
    congrats: 'অভিনন্দন!',
    waiting: 'আপনি অপেক্ষমাণ তালিকায় আছেন',
    waitingPos: 'অপেক্ষমাণ তালিকায় অবস্থান: {n}',
    result: 'ফলাফল',
    print: 'প্রিন্ট',
    share: 'শেয়ার',
    copied: 'লিংক কপি হয়েছে',
    fullList: 'সম্পূর্ণ তালিকা',
    filterPlaceholder: 'নাম বা রোল দিয়ে খুঁজুন…',
    filterByStatus: 'অবস্থা অনুযায়ী ছাঁকুন',
    all: 'সব',
    noMatch: 'কোনো মিল পাওয়া যায়নি।',
    showMore: 'আরও দেখুন (বাকি {n})',
    lastUpdated: 'সর্বশেষ হালনাগাদ: {v}',
    language: 'ভাষা',
    contact: 'যোগাযোগ',
    allRights: 'সর্বস্বত্ব সংরক্ষিত',
    contactHelp: 'যোগাযোগ: {phone}',
    facebook: 'ফেসবুক পেজ',
    menu: 'মেনু',
    contactTitle: 'যোগাযোগ করুন',
    people: 'পরিচিতি',
    students: 'শিক্ষার্থী',
    teachers: 'শিক্ষক',
    staff: 'কর্মচারী',
    underConstruction: 'এই পাতার কাজ চলছে।',
    underConstructionNote: 'শিক্ষার্থীদের তথ্য শীঘ্রই এখানে যোগ করা হবে। পরে আবার দেখুন।',
    listComingSoon: 'তালিকা শীঘ্রই যোগ করা হবে।',
    peopleN: '{n} জন',
    teachersIntro: 'আমাদের শিক্ষকমণ্ডলী (জ্যেষ্ঠতা অনুসারে)।',
    staffIntro: 'বিদ্যালয়ের দাপ্তরিক ও সহায়ক কর্মচারীবৃন্দ।',
    adminContact: 'অ্যাডমিন যোগাযোগ',
    address: 'ঠিকানা',
    followFb: 'সর্বশেষ নোটিশের জন্য আমাদের ফেসবুক পেজ ফলো করুন',
  },
}

const BN_DIGITS = '০১২৩৪৫৬৭৮৯'
// +8801303094716 -> +880 1303-094716 (readable), Bangla digits in bn mode
export const formatPhone = (p) => String(p).replace(/^\+880(\d{4})(\d{6})$/, '+880 $1-$2')

export const toBnDigits = (s) => String(s).replace(/\d/g, (d) => BN_DIGITS[d])

export function initialLang() {
  try {
    const saved = localStorage.getItem('lang')
    if (saved && LANGS[saved]) return saved
  } catch { /* storage blocked */ }
  return /^bn/i.test(navigator.language || '') ? 'bn' : 'en'
}

export function makeT(lang) {
  const num = (v) => (lang === 'bn' ? toBnDigits(v) : String(v))
  const t = (key, vars = {}) => {
    let s = STRINGS[lang][key] ?? STRINGS.en[key] ?? key
    for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v)
    return s
  }
  // Config values may be a plain string or { en, bn }.
  const pick = (v) => (v && typeof v === 'object' ? v[lang] ?? v.en : v)
  const locale = lang === 'bn' ? 'bn-BD' : 'en-GB'
  return { lang, t, num, pick, locale }
}

export const LangContext = createContext(makeT('en'))
export const useT = () => useContext(LangContext)
