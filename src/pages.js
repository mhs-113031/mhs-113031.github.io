// Text of the About Us, Terms of Use and Privacy pages: public/pages.json, edited in the admin
// panel (Pages). Without the file (or for a page missing from it) the defaults below are shown.
//
// {
//   "about":   { "intro": { "en": "", "bn": "" }, "sections": [{ "h": { "en", "bn" }, "body": { "en", "bn" } }], "updated": "2026-12-24" },
//   "terms":   { … same … },
//   "privacy": { … same … }
// }
//
// Body text: paragraphs separated by an empty line; lines starting with "- " are a bullet list.
// {school} is replaced with the school's name (from Settings). An empty intro on About Us shows
// the school's name, address and year founded.
import { useEffect, useState } from 'react'

export const PAGES_PATH = 'public/pages.json'
export const PAGE_IDS = ['about', 'terms', 'privacy']

const S = (h, en, bn) => ({ h, body: { en, bn } })
const T = (en, bn) => ({ en, bn })

export const DEFAULT_PAGES = {
  about: {
    intro: T('', ''),
    sections: [
      S(T('About this website', 'এই ওয়েবসাইট সম্পর্কে'),
        'This is the official results portal of {school}. The school publishes its admission and exam results here, so that students and parents can check them from home. Results, notices and the teachers and staff list are kept up to date by the school.\n\nEach result opens at its announced time; until then the page shows a countdown.',
        'এটি {school}-এর অফিসিয়াল ফলাফল পোর্টাল। বিদ্যালয় এখানে ভর্তি ও পরীক্ষার ফলাফল প্রকাশ করে, যাতে শিক্ষার্থী ও অভিভাবকেরা ঘরে বসেই ফলাফল দেখতে পারেন। ফলাফল, নোটিশ ও শিক্ষক-কর্মচারীদের তথ্য বিদ্যালয় কর্তৃপক্ষ হালনাগাদ করে।\n\nপ্রতিটি ফলাফল ঘোষিত সময়ে প্রকাশিত হয়; তার আগে পেজে কাউন্টডাউন দেখা যায়।'),
    ],
    updated: '2026-12-24',
  },
  terms: {
    intro: T('The rules for using this website.', 'এই ওয়েবসাইট ব্যবহারের নিয়ম।'),
    sections: [
      S(T('1. About these terms', '১. এই শর্তাবলি সম্পর্কে'),
        'This website is run by {school} to publish its results and notices. By using it you agree to these terms.',
        'ফলাফল ও নোটিশ প্রকাশের জন্য {school} এই ওয়েবসাইট পরিচালনা করে। ওয়েবসাইট ব্যবহার করলে আপনি এই শর্তাবলিতে সম্মত বলে গণ্য হবেন।'),
      S(T('2. Results shown here', '২. এখানে প্রকাশিত ফলাফল'),
        'Results are published by the school for information. The school takes care to publish them correctly, but mistakes in typing or uploading are possible.\n\nIf anything here differs from the school’s official records (mark sheets, tabulation sheets, admission documents), the school’s official records are correct. Admission and promotion follow the school’s official decisions.\n\nIf you find a mistake in your result, contact the school office. Do not rely on a printout of this website as an official certificate.',
        'বিদ্যালয় তথ্য জানানোর জন্য এখানে ফলাফল প্রকাশ করে। সঠিকভাবে প্রকাশের সর্বোচ্চ চেষ্টা করা হয়, তবে টাইপ বা আপলোডে ভুল হতে পারে।\n\nএখানকার কোনো তথ্য বিদ্যালয়ের অফিসিয়াল রেকর্ডের (মার্কশিট, টেবুলেশন শিট, ভর্তির কাগজপত্র) সাথে না মিললে অফিসিয়াল রেকর্ডই সঠিক বলে গণ্য হবে। ভর্তি ও শ্রেণি উত্তরণ বিদ্যালয়ের অফিসিয়াল সিদ্ধান্ত অনুযায়ী হবে।\n\nনিজের ফলাফলে ভুল পেলে বিদ্যালয়ের অফিসে যোগাযোগ করুন। এই ওয়েবসাইটের প্রিন্ট অফিসিয়াল সনদ হিসেবে ব্যবহার করবেন না।'),
      S(T('3. Publish times', '৩. প্রকাশের সময়'),
        'Each result opens at the time the school announces. The school may change a publish time, correct a published result or take it down for correction.',
        'প্রতিটি ফলাফল বিদ্যালয়ের ঘোষিত সময়ে প্রকাশিত হয়। বিদ্যালয় প্রকাশের সময় পরিবর্তন, প্রকাশিত ফলাফল সংশোধন বা সংশোধনের জন্য সাময়িকভাবে সরিয়ে নিতে পারে।'),
      S(T('4. Fair use', '৪. যথাযথ ব্যবহার'),
        '- Look up only your own result, or a result you have the student’s or guardian’s permission to see.\n- Do not copy the results in bulk, republish them elsewhere, or use them to harass or embarrass anyone.\n- Do not try to get into the admin area, change the website, or overload it with automated requests.',
        '- শুধু নিজের ফলাফল, অথবা শিক্ষার্থী বা অভিভাবকের অনুমতি আছে এমন ফলাফল দেখুন।\n- ফলাফল একসাথে কপি করে অন্য কোথাও প্রকাশ করবেন না, বা কাউকে হয়রানি বা বিব্রত করতে ব্যবহার করবেন না।\n- অ্যাডমিন অংশে প্রবেশ, ওয়েবসাইট পরিবর্তন বা স্বয়ংক্রিয় অনুরোধ পাঠিয়ে ওয়েবসাইট ধীর করার চেষ্টা করবেন না।'),
      S(T('5. Content and links', '৫. বিষয়বস্তু ও লিংক'),
        'The text, logo and design of this website belong to {school}. You may print or share your own result.\n\nLinks to other sites (for example Facebook or Google Maps) are provided for convenience; those sites have their own terms.',
        'এই ওয়েবসাইটের লেখা, লোগো ও নকশা {school}-এর। আপনি নিজের ফলাফল প্রিন্ট বা শেয়ার করতে পারেন।\n\nঅন্য ওয়েবসাইটের লিংক (যেমন ফেসবুক বা গুগল ম্যাপস) সুবিধার জন্য দেওয়া; সেসব সাইটের নিজস্ব শর্তাবলি আছে।'),
      S(T('6. Availability', '৬. ওয়েবসাইটের প্রাপ্যতা'),
        'The website is provided as it is. It may be slow or unavailable at times, especially just after a result opens; please try again a little later.',
        'ওয়েবসাইটটি যেমন আছে তেমনভাবে দেওয়া হয়। মাঝে মাঝে, বিশেষ করে ফলাফল প্রকাশের ঠিক পরে, এটি ধীর বা সাময়িকভাবে বন্ধ থাকতে পারে; কিছুক্ষণ পর আবার চেষ্টা করুন।'),
      S(T('7. Student accounts and the blog (beta)', '৭. শিক্ষার্থী অ্যাকাউন্ট ও ব্লগ (বেটা)'),
        'Student accounts and the blog are new and still being tested, so they may change or stop for a while.\n- Sign up only with your own true details, and keep your password to yourself.\n- Write only your own work. Be respectful; do not write anyone’s phone number, address or other private details.\n- The school reads every post before publishing it, may edit or refuse it, and may remove posts or accounts at any time.',
        'শিক্ষার্থী অ্যাকাউন্ট ও ব্লগ নতুন এবং এখনো পরীক্ষা চলছে, তাই এগুলো বদলাতে বা কিছু সময় বন্ধ থাকতে পারে।\n- শুধু নিজের সঠিক তথ্য দিয়ে নিবন্ধন করুন, এবং পাসওয়ার্ড কাউকে দেবেন না।\n- শুধু নিজের লেখা দিন। সম্মান বজায় রাখুন; কারও ফোন নম্বর, ঠিকানা বা অন্য ব্যক্তিগত তথ্য লিখবেন না।\n- প্রকাশের আগে বিদ্যালয় প্রতিটি লেখা পড়ে, সম্পাদনা বা বাতিল করতে পারে, এবং যেকোনো সময় লেখা বা অ্যাকাউন্ট সরিয়ে দিতে পারে।'),
      S(T('8. Changes', '৮. পরিবর্তন'),
        'The school may update these terms. The date at the bottom shows the latest version.',
        'বিদ্যালয় এই শর্তাবলি হালনাগাদ করতে পারে। নিচের তারিখটি সর্বশেষ সংস্করণ নির্দেশ করে।'),
    ],
    updated: '2026-12-24',
  },
  privacy: {
    intro: T('What is published, what is not, and what this website collects.', 'কোন তথ্য প্রকাশ করা হয়, কোনটি হয় না, এবং ওয়েবসাইট কী সংগ্রহ করে।'),
    sections: [
      S(T('What is published', 'যা প্রকাশ করা হয়'),
        'To announce its results, the school publishes on this website:\n- Students and applicants: name, class, roll number, and the result itself (marks, grades, merit position, pass or fail, selected or not). Exam results also include the father’s name and group, as on the school’s result sheet.\n- Teachers and staff: name, designation and photo.',
        'ফলাফল ঘোষণার জন্য বিদ্যালয় এই ওয়েবসাইটে প্রকাশ করে:\n- শিক্ষার্থী ও ভর্তিচ্ছু: নাম, শ্রেণি, রোল নম্বর এবং ফলাফল (নম্বর, গ্রেড, মেধাস্থান, পাস/ফেল, নির্বাচিত কিনা)। পরীক্ষার ফলাফলে বিদ্যালয়ের ফলাফল শিটের মতো পিতার নাম ও বিভাগও থাকে।\n- শিক্ষক ও কর্মচারী: নাম, পদবি ও ছবি।'),
      S(T('What is never published', 'যা কখনো প্রকাশ করা হয় না'),
        '- Phone numbers and dates of birth of teachers and staff. The school keeps these privately.\n- Students’ dates of birth, addresses and phone numbers.',
        '- শিক্ষক ও কর্মচারীদের ফোন নম্বর ও জন্মতারিখ। বিদ্যালয় এগুলো গোপন রাখে।\n- শিক্ষার্থীদের জন্মতারিখ, ঠিকানা ও ফোন নম্বর।'),
      S(T('What we collect from visitors', 'দর্শনার্থীদের কাছ থেকে যা সংগ্রহ করা হয়'),
        'You don’t need an account to see results, and the result pages ask for no personal information. The roll number you type is used only in your browser to find your result; it is not sent anywhere.\n\nThe visit counter in the footer and the school’s visitor reports are kept in Google Firebase. Each visit adds 1 to a total, and while a page is open it adds 1 each minute to an “online now” count.\n\nFor the reports, which only school admins can see, each page you open adds 1 to that day’s counts: for the page’s name (for example Home, Blog or Admission Result), the hour, and, once a day, the kind of device (phone, tablet or computer, from the screen size), the website language, and the kind of site you came from (Google, Facebook, another site or none). When you look up a result, 1 is added to that result’s lookups. Only these counts are sent: never your roll number or class, a name, the address of the site you came from, or any visitor ID, so nobody can tell from the reports who visited or what they looked up.\n\nAs with any website, Firebase’s servers can see your IP address and browser details when your browser contacts them.',
        'ফলাফল দেখতে কোনো অ্যাকাউন্ট লাগে না, এবং ফলাফলের পেজে কোনো ব্যক্তিগত তথ্য চাওয়া হয় না। আপনি যে রোল নম্বর লেখেন তা শুধু আপনার ব্রাউজারে ফলাফল খুঁজতে ব্যবহৃত হয়; কোথাও পাঠানো হয় না।\n\nফুটারের ভিজিট কাউন্টার ও বিদ্যালয়ের দর্শনার্থী রিপোর্ট গুগল ফায়ারবেসে রাখা হয়। প্রতিটি ভিজিটে মোট সংখ্যায় ১ যোগ হয়, এবং পেজ খোলা থাকলে প্রতি মিনিটে “এখন অনলাইন” সংখ্যায় ১ যোগ হয়।\n\nরিপোর্টের জন্য, যা শুধু বিদ্যালয়ের অ্যাডমিনরা দেখতে পারেন, আপনি যে পেজ খোলেন তার জন্য সেদিনের হিসাবে ১ যোগ হয়: পেজের নাম (যেমন হোম, ব্লগ বা ভর্তির ফলাফল), সময়ের ঘণ্টা, এবং দিনে একবার ডিভাইসের ধরন (স্ক্রিনের মাপ থেকে ফোন, ট্যাবলেট বা কম্পিউটার), ওয়েবসাইটের ভাষা ও আপনি কোন ধরনের সাইট থেকে এসেছেন (গুগল, ফেসবুক, অন্য সাইট বা কোনোটি নয়)। ফলাফল খুঁজলে সেই ফলাফলের খোঁজার সংখ্যায় ১ যোগ হয়। শুধু এই সংখ্যাগুলো পাঠানো হয়: আপনার রোল বা শ্রেণি, নাম, যে সাইট থেকে এসেছেন তার ঠিকানা বা কোনো ভিজিটর আইডি কখনো নয়, তাই রিপোর্ট দেখে কেউ বুঝতে পারে না কে ভিজিট করেছেন বা কী খুঁজেছেন।\n\nঅন্য যেকোনো ওয়েবসাইটের মতো, আপনার ব্রাউজার যোগাযোগ করলে ফায়ারবেসের সার্ভার আপনার আইপি ঠিকানা ও ব্রাউজারের তথ্য দেখতে পারে।'),
      S(T('Student accounts and the blog (beta)', 'শিক্ষার্থী অ্যাকাউন্ট ও ব্লগ (বেটা)'),
        'Students and ex-students can create an account to write for the students’ blog. This is a new (beta) feature. If you sign up, you give:\n- your name, father’s name, class and group (or that you are an ex-student), a username and a password;\n- if you choose to, an email address and a phone number.\n\nThese are kept in Google Firebase. Only you and the school’s admins can see your profile; your phone and email are never published. Your password is handled by Firebase Authentication and the school cannot see it. Your browser keeps you logged in until you log out.\n\nA teacher checks each account before it can be used, and reads each post before it is published. A published post shows your name and class. If you are under 18, please sign up only with your parent’s or guardian’s knowledge.\n\nYou can delete your account and your unpublished posts at any time from My account, or ask the school to do it. To remove a published post, contact the school.',
        'শিক্ষার্থী ও প্রাক্তন শিক্ষার্থীরা শিক্ষার্থী ব্লগে লেখার জন্য অ্যাকাউন্ট খুলতে পারে। এটি একটি নতুন (বেটা) সুবিধা। নিবন্ধন করলে আপনি দেন:\n- আপনার নাম, পিতার নাম, শ্রেণি ও বিভাগ (অথবা আপনি প্রাক্তন শিক্ষার্থী কিনা), একটি ইউজারনেম ও পাসওয়ার্ড;\n- চাইলে একটি ইমেইল ঠিকানা ও ফোন নম্বর।\n\nএগুলো গুগল ফায়ারবেসে রাখা হয়। আপনার প্রোফাইল শুধু আপনি ও বিদ্যালয়ের অ্যাডমিনরা দেখতে পারেন; আপনার ফোন ও ইমেইল কখনো প্রকাশ করা হয় না। পাসওয়ার্ড ফায়ারবেস অথেনটিকেশন সামলায়, বিদ্যালয় তা দেখতে পারে না। লগআউট না করা পর্যন্ত আপনার ব্রাউজার আপনাকে লগইন রাখে।\n\nব্যবহারের আগে একজন শিক্ষক প্রতিটি অ্যাকাউন্ট যাচাই করেন, এবং প্রকাশের আগে প্রতিটি লেখা পড়েন। প্রকাশিত লেখায় আপনার নাম ও শ্রেণি দেখায়। আপনার বয়স ১৮-এর কম হলে অভিভাবকের জানামতে নিবন্ধন করুন।\n\nআমার অ্যাকাউন্ট থেকে যেকোনো সময় আপনার অ্যাকাউন্ট ও অপ্রকাশিত লেখা মুছতে পারেন, অথবা বিদ্যালয়কে মুছে দিতে বলতে পারেন। প্রকাশিত লেখা সরাতে বিদ্যালয়ের সাথে যোগাযোগ করুন।'),
      S(T('Photo gallery', 'ফটো গ্যালারি'),
        'The school publishes photos of school events in the gallery. If you or your child appear in a photo and want it removed, contact the school.',
        'বিদ্যালয় গ্যালারিতে বিদ্যালয়ের অনুষ্ঠানের ছবি প্রকাশ করে। কোনো ছবিতে আপনি বা আপনার সন্তান থাকলে এবং তা সরাতে চাইলে বিদ্যালয়ের সাথে যোগাযোগ করুন।'),
      S(T('Saved in your browser', 'আপনার ব্রাউজারে যা সংরক্ষিত থাকে'),
        'The website saves a few small settings in your own browser (local storage), not on any server:\n- your language (English or Bangla),\n- which result tab you last used,\n- whether this browser was already counted by the visit counter and the reports today, and whether it has visited before,\n- if you log in to a student account, your login (until you log out),\n- a preview setting used only by school staff.',
        'ওয়েবসাইট কয়েকটি ছোট সেটিং আপনার নিজের ব্রাউজারে (লোকাল স্টোরেজে) রাখে, কোনো সার্ভারে নয়:\n- আপনার ভাষা (ইংরেজি বা বাংলা),\n- শেষবার কোন ফলাফল ট্যাব ব্যবহার করেছেন,\n- ভিজিট কাউন্টার ও আজকের রিপোর্টে এই ব্রাউজারটি আগেই গোনা হয়েছে কিনা, এবং আগে কখনো ভিজিট করেছে কিনা,\n- শিক্ষার্থী অ্যাকাউন্টে লগইন করলে আপনার লগইন (লগআউট না করা পর্যন্ত),\n- একটি প্রিভিউ সেটিং, যা শুধু বিদ্যালয়ের কর্মীরা ব্যবহার করেন।'),
      S(T('Result files are public', 'ফলাফলের ফাইল উন্মুক্ত'),
        'Published result files can be opened by anyone who has the website address, like the rest of the website. Before a result’s publish time the page shows a countdown, but please do not treat the website as a private record.',
        'প্রকাশিত ফলাফলের ফাইল, ওয়েবসাইটের অন্য অংশের মতোই, ঠিকানা জানা যে কেউ খুলতে পারেন। প্রকাশের সময়ের আগে পেজে কাউন্টডাউন দেখায়, তবে ওয়েবসাইটটিকে গোপন রেকর্ড হিসেবে ধরবেন না।'),
      S(T('Other services', 'অন্যান্য সেবা'),
        'The website uses these services, which can see your IP address when your browser contacts them, under their own privacy policies:\n- GitHub Pages, which hosts the website and its result files.\n- Google Fonts, for the website’s fonts.\n- Google Maps, for the map on the Contact page.\n- Google Firebase, for the visit counter, student accounts and the blog.\n- Facebook, only if you open the school’s Facebook page.',
        'ওয়েবসাইটটি নিচের সেবাগুলো ব্যবহার করে; আপনার ব্রাউজার এগুলোর সাথে যোগাযোগ করলে তারা নিজ নিজ গোপনীয়তা নীতি অনুযায়ী আপনার আইপি ঠিকানা দেখতে পারে:\n- গিটহাব পেজেস, যেখানে ওয়েবসাইট ও ফলাফলের ফাইল রাখা হয়।\n- গুগল ফন্টস, ওয়েবসাইটের ফন্টের জন্য।\n- গুগল ম্যাপস, যোগাযোগ পেজের মানচিত্রের জন্য।\n- গুগল ফায়ারবেস, ভিজিট কাউন্টার, শিক্ষার্থী অ্যাকাউন্ট ও ব্লগের জন্য।\n- ফেসবুক, শুধু আপনি বিদ্যালয়ের ফেসবুক পেজ খুললে।'),
      S(T('Corrections and removal', 'সংশোধন ও অপসারণ'),
        'If your or your child’s details are wrong, or you have a concern about what is published, contact {school}. The school will correct or remove information where appropriate.',
        'আপনার বা আপনার সন্তানের তথ্যে ভুল থাকলে, বা প্রকাশিত কোনো তথ্য নিয়ে আপত্তি থাকলে, {school}-এর সাথে যোগাযোগ করুন। প্রয়োজন অনুযায়ী বিদ্যালয় তথ্য সংশোধন বা অপসারণ করবে।'),
      S(T('Changes', 'পরিবর্তন'),
        'The school may update this policy. The date at the bottom shows the latest version.',
        'বিদ্যালয় এই নীতি হালনাগাদ করতে পারে। নিচের তারিখটি সর্বশেষ সংস্করণ নির্দেশ করে।'),
    ],
    updated: '2026-12-24',
  },
}

// A page from the file, or its default when the file doesn't have it (or has no sections).
export function pageOf(file, id) {
  const p = file?.[id]
  return p && Array.isArray(p.sections) ? { ...DEFAULT_PAGES[id], ...p } : DEFAULT_PAGES[id]
}

// Body text -> blocks: { p: 'text' } or { li: ['item', …] }
export function parseBody(text) {
  const blocks = []
  for (const para of String(text || '').replace(/\r/g, '').split(/\n\s*\n/)) {
    for (const line of para.split('\n')) {
      const t = line.trim()
      if (!t) continue
      const item = t.match(/^[-•*]\s+(.*)$/)
      const last = blocks.at(-1)
      if (item) {
        if (last?.li && !last.closed) last.li.push(item[1])
        else blocks.push({ li: [item[1]] })
      } else if (last?.p !== undefined && !last.closed) last.p += ` ${t}`
      else blocks.push({ p: t })
    }
    if (blocks.length) blocks.at(-1).closed = true
  }
  return blocks
}

// One language of a { en, bn } pair; Bangla falls back to English when empty.
export const textOf = (pair, lang) => (lang === 'bn' ? pair?.bn || pair?.en : pair?.en || pair?.bn) || ''

// public/pages.json, loaded once per page visit (null until loaded or when missing).
let cache = null
export function usePagesFile() {
  const [file, setFile] = useState(cache)
  useEffect(() => {
    if (cache) return
    let cancelled = false
    // A slow file never holds the page up: after 6 s the built-in text is shown.
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 6000)
    fetch(`./pages.json?t=${Date.now()}`, { cache: 'no-store', signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null) // missing (dev servers answer with index.html) or offline: defaults
      .then((data) => {
        clearTimeout(timer)
        cache = data && typeof data === 'object' ? data : {}
        if (!cancelled) setFile(cache)
      })
    return () => { cancelled = true }
  }, [])
  return file
}
