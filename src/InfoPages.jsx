// About Us, Terms of Use and Privacy pages (#about, #terms, #privacy).
// The text is kept here in both languages; school details come from SCHOOL (admin Settings).
import { SCHOOL } from './config.js'
import { useT, formatPhone } from './i18n.js'
import Icon from './Icon.jsx'

const UPDATED = { en: '24 December 2026', bn: '২৪ ডিসেম্বর ২০২৬' }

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

// Sections: [{ h, p: [paragraphs], li: [list items] }] in the current language.
function Sections({ items }) {
  return (
    <article className="card info-body">
      {items.map((s) => (
        <section key={s.h} className="info-sec">
          <h3>{s.h}</h3>
          {(s.p || []).map((p, i) => <p key={i}>{p}</p>)}
          {s.li && <ul>{s.li.map((x, i) => <li key={i}>{x}</li>)}</ul>}
        </section>
      ))}
    </article>
  )
}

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

const Updated = () => {
  const { pick, lang } = useT()
  return <p className="muted small info-updated">{lang === 'bn' ? 'সর্বশেষ হালনাগাদ: ' : 'Last updated: '}{pick(UPDATED)}</p>
}

/* ---------------- About Us ---------------- */

export function About() {
  const { t, pick, num, lang } = useT()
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
          <p>{bn
            ? `${name}${address ? `, ${address}` : ''}${SCHOOL.established ? `। প্রতিষ্ঠিত ${num(SCHOOL.established)} সালে।` : '।'}`
            : `${name}${address ? `, ${address}` : ''}${SCHOOL.established ? `. Established in ${SCHOOL.established}.` : '.'}`}</p>
        </div>
      </section>

      {facts.length > 0 && (
        <dl className="info-facts">
          {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
      )}

      <article className="card info-body">
        <section className="info-sec">
          <h3>{bn ? 'এই ওয়েবসাইট সম্পর্কে' : 'About this website'}</h3>
          <p>{bn
            ? `এটি ${name}-এর অফিসিয়াল ফলাফল পোর্টাল। বিদ্যালয় এখানে ভর্তি ও পরীক্ষার ফলাফল প্রকাশ করে, যাতে শিক্ষার্থী ও অভিভাবকেরা ঘরে বসেই ফলাফল দেখতে পারেন। ফলাফল, নোটিশ ও শিক্ষক-কর্মচারীদের তথ্য বিদ্যালয় কর্তৃপক্ষ হালনাগাদ করে।`
            : `This is the official results portal of ${name}. The school publishes its admission and exam results here, so that students and parents can check them from home. Results, notices and the teachers and staff list are kept up to date by the school.`}</p>
          <p>{bn
            ? 'প্রতিটি ফলাফল ঘোষিত সময়ে প্রকাশিত হয়; তার আগে পেজে কাউন্টডাউন দেখা যায়।'
            : 'Each result opens at its announced time; until then the page shows a countdown.'}</p>
        </section>
      </article>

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

/* ---------------- Terms of Use ---------------- */

const TERMS = (name) => ({
  en: [
    { h: '1. About these terms', p: [`This website is run by ${name} to publish its results and notices. By using it you agree to these terms.`] },
    { h: '2. Results shown here', p: [
      'Results are published by the school for information. The school takes care to publish them correctly, but mistakes in typing or uploading are possible.',
      'If anything here differs from the school’s official records (mark sheets, tabulation sheets, admission documents), the school’s official records are correct. Admission and promotion follow the school’s official decisions.',
      'If you find a mistake in your result, contact the school office. Do not rely on a printout of this website as an official certificate.',
    ] },
    { h: '3. Publish times', p: ['Each result opens at the time the school announces. The school may change a publish time, correct a published result or take it down for correction.'] },
    { h: '4. Fair use', li: [
      'Look up only your own result, or a result you have the student’s or guardian’s permission to see.',
      'Do not copy the results in bulk, republish them elsewhere, or use them to harass or embarrass anyone.',
      'Do not try to get into the admin area, change the website, or overload it with automated requests.',
    ] },
    { h: '5. Content and links', p: [
      `The text, logo and design of this website belong to ${name}. You may print or share your own result.`,
      'Links to other sites (for example Facebook or Google Maps) are provided for convenience; those sites have their own terms.',
    ] },
    { h: '6. Availability', p: ['The website is provided as it is. It may be slow or unavailable at times, especially just after a result opens; please try again a little later.'] },
    { h: '7. Changes', p: ['The school may update these terms. The date at the bottom shows the latest version.'] },
  ],
  bn: [
    { h: '১. এই শর্তাবলি সম্পর্কে', p: [`ফলাফল ও নোটিশ প্রকাশের জন্য ${name} এই ওয়েবসাইট পরিচালনা করে। ওয়েবসাইট ব্যবহার করলে আপনি এই শর্তাবলিতে সম্মত বলে গণ্য হবেন।`] },
    { h: '২. এখানে প্রকাশিত ফলাফল', p: [
      'বিদ্যালয় তথ্য জানানোর জন্য এখানে ফলাফল প্রকাশ করে। সঠিকভাবে প্রকাশের সর্বোচ্চ চেষ্টা করা হয়, তবে টাইপ বা আপলোডে ভুল হতে পারে।',
      'এখানকার কোনো তথ্য বিদ্যালয়ের অফিসিয়াল রেকর্ডের (মার্কশিট, টেবুলেশন শিট, ভর্তির কাগজপত্র) সাথে না মিললে অফিসিয়াল রেকর্ডই সঠিক বলে গণ্য হবে। ভর্তি ও শ্রেণি উত্তরণ বিদ্যালয়ের অফিসিয়াল সিদ্ধান্ত অনুযায়ী হবে।',
      'নিজের ফলাফলে ভুল পেলে বিদ্যালয়ের অফিসে যোগাযোগ করুন। এই ওয়েবসাইটের প্রিন্ট অফিসিয়াল সনদ হিসেবে ব্যবহার করবেন না।',
    ] },
    { h: '৩. প্রকাশের সময়', p: ['প্রতিটি ফলাফল বিদ্যালয়ের ঘোষিত সময়ে প্রকাশিত হয়। বিদ্যালয় প্রকাশের সময় পরিবর্তন, প্রকাশিত ফলাফল সংশোধন বা সংশোধনের জন্য সাময়িকভাবে সরিয়ে নিতে পারে।'] },
    { h: '৪. যথাযথ ব্যবহার', li: [
      'শুধু নিজের ফলাফল, অথবা শিক্ষার্থী বা অভিভাবকের অনুমতি আছে এমন ফলাফল দেখুন।',
      'ফলাফল একসাথে কপি করে অন্য কোথাও প্রকাশ করবেন না, বা কাউকে হয়রানি বা বিব্রত করতে ব্যবহার করবেন না।',
      'অ্যাডমিন অংশে প্রবেশ, ওয়েবসাইট পরিবর্তন বা স্বয়ংক্রিয় অনুরোধ পাঠিয়ে ওয়েবসাইট ধীর করার চেষ্টা করবেন না।',
    ] },
    { h: '৫. বিষয়বস্তু ও লিংক', p: [
      `এই ওয়েবসাইটের লেখা, লোগো ও নকশা ${name}-এর। আপনি নিজের ফলাফল প্রিন্ট বা শেয়ার করতে পারেন।`,
      'অন্য ওয়েবসাইটের লিংক (যেমন ফেসবুক বা গুগল ম্যাপস) সুবিধার জন্য দেওয়া; সেসব সাইটের নিজস্ব শর্তাবলি আছে।',
    ] },
    { h: '৬. ওয়েবসাইটের প্রাপ্যতা', p: ['ওয়েবসাইটটি যেমন আছে তেমনভাবে দেওয়া হয়। মাঝে মাঝে, বিশেষ করে ফলাফল প্রকাশের ঠিক পরে, এটি ধীর বা সাময়িকভাবে বন্ধ থাকতে পারে; কিছুক্ষণ পর আবার চেষ্টা করুন।'] },
    { h: '৭. পরিবর্তন', p: ['বিদ্যালয় এই শর্তাবলি হালনাগাদ করতে পারে। নিচের তারিখটি সর্বশেষ সংস্করণ নির্দেশ করে।'] },
  ],
})

export function Terms() {
  const { t, pick, lang } = useT()
  const name = pick(SCHOOL.name)
  return (
    <div className="info-page">
      <PageHero icon="file" title={t('terms')}
        intro={lang === 'bn' ? 'এই ওয়েবসাইট ব্যবহারের নিয়ম।' : 'The rules for using this website.'} />
      <Sections items={TERMS(name)[lang === 'bn' ? 'bn' : 'en']} />
      <Updated />
      <ContactLine />
    </div>
  )
}

/* ---------------- Privacy ---------------- */

const PRIVACY = (name) => ({
  en: [
    { h: 'What is published', p: ['To announce its results, the school publishes on this website:'], li: [
      'Students and applicants: name, class, roll number, and the result itself (marks, grades, merit position, pass or fail, selected or not). Exam results also include the father’s name and group, as on the school’s result sheet.',
      'Teachers and staff: name, designation and photo.',
    ] },
    { h: 'What is never published', li: [
      'Phone numbers and dates of birth of teachers and staff. The school keeps these privately.',
      'Students’ dates of birth, addresses and phone numbers.',
    ] },
    { h: 'What we collect from visitors', p: [
      'There are no accounts or forms on this website, and you are not asked for any personal information. The roll number you type is used only in your browser to find your result; it is not sent anywhere.',
      'The visit counter in the footer is kept in Google Firebase. Each visit adds 1 to a total, and while a page is open it adds 1 each minute to an “online now” count. Only these numbers are sent: no page address, class, roll number, name or visitor ID. As with any website, Firebase’s servers can see your IP address and browser details when your browser contacts them.',
    ] },
    { h: 'Saved in your browser', p: ['The website saves a few small settings in your own browser (local storage), not on any server:'], li: [
      'your language (English or Bangla),',
      'which result tab you last used,',
      'whether this browser was already counted by the visit counter,',
      'a preview setting used only by school staff.',
    ] },
    { h: 'Result files are public', p: ['Published result files can be opened by anyone who has the website address, like the rest of the website. Before a result’s publish time the page shows a countdown, but please do not treat the website as a private record.'] },
    { h: 'Other services', p: ['The website uses these services, which can see your IP address when your browser contacts them, under their own privacy policies:'], li: [
      'GitHub Pages, which hosts the website and its result files.',
      'Google Fonts, for the website’s fonts.',
      'Google Maps, for the map on the Contact page.',
      'Google Firebase, for the visit counter.',
      'Facebook, only if you open the school’s Facebook page.',
    ] },
    { h: 'Corrections and removal', p: [`If your or your child’s details are wrong, or you have a concern about what is published, contact ${name}. The school will correct or remove information where appropriate.`] },
    { h: 'Changes', p: ['The school may update this policy. The date at the bottom shows the latest version.'] },
  ],
  bn: [
    { h: 'যা প্রকাশ করা হয়', p: ['ফলাফল ঘোষণার জন্য বিদ্যালয় এই ওয়েবসাইটে প্রকাশ করে:'], li: [
      'শিক্ষার্থী ও ভর্তিচ্ছু: নাম, শ্রেণি, রোল নম্বর এবং ফলাফল (নম্বর, গ্রেড, মেধাস্থান, পাস/ফেল, নির্বাচিত কিনা)। পরীক্ষার ফলাফলে বিদ্যালয়ের ফলাফল শিটের মতো পিতার নাম ও বিভাগও থাকে।',
      'শিক্ষক ও কর্মচারী: নাম, পদবি ও ছবি।',
    ] },
    { h: 'যা কখনো প্রকাশ করা হয় না', li: [
      'শিক্ষক ও কর্মচারীদের ফোন নম্বর ও জন্মতারিখ। বিদ্যালয় এগুলো গোপন রাখে।',
      'শিক্ষার্থীদের জন্মতারিখ, ঠিকানা ও ফোন নম্বর।',
    ] },
    { h: 'দর্শনার্থীদের কাছ থেকে যা সংগ্রহ করা হয়', p: [
      'এই ওয়েবসাইটে কোনো অ্যাকাউন্ট বা ফর্ম নেই, এবং আপনার কাছে কোনো ব্যক্তিগত তথ্য চাওয়া হয় না। আপনি যে রোল নম্বর লেখেন তা শুধু আপনার ব্রাউজারে ফলাফল খুঁজতে ব্যবহৃত হয়; কোথাও পাঠানো হয় না।',
      'ফুটারের ভিজিট কাউন্টার গুগল ফায়ারবেসে রাখা হয়। প্রতিটি ভিজিটে মোট সংখ্যায় ১ যোগ হয়, এবং পেজ খোলা থাকলে প্রতি মিনিটে “এখন অনলাইন” সংখ্যায় ১ যোগ হয়। শুধু এই সংখ্যাগুলো পাঠানো হয়: পেজের ঠিকানা, শ্রেণি, রোল, নাম বা ভিজিটর আইডি নয়। অন্য যেকোনো ওয়েবসাইটের মতো, আপনার ব্রাউজার যোগাযোগ করলে ফায়ারবেসের সার্ভার আপনার আইপি ঠিকানা ও ব্রাউজারের তথ্য দেখতে পারে।',
    ] },
    { h: 'আপনার ব্রাউজারে যা সংরক্ষিত থাকে', p: ['ওয়েবসাইট কয়েকটি ছোট সেটিং আপনার নিজের ব্রাউজারে (লোকাল স্টোরেজে) রাখে, কোনো সার্ভারে নয়:'], li: [
      'আপনার ভাষা (ইংরেজি বা বাংলা),',
      'শেষবার কোন ফলাফল ট্যাব ব্যবহার করেছেন,',
      'ভিজিট কাউন্টারে এই ব্রাউজারটি আগেই গোনা হয়েছে কিনা,',
      'একটি প্রিভিউ সেটিং, যা শুধু বিদ্যালয়ের কর্মীরা ব্যবহার করেন।',
    ] },
    { h: 'ফলাফলের ফাইল উন্মুক্ত', p: ['প্রকাশিত ফলাফলের ফাইল, ওয়েবসাইটের অন্য অংশের মতোই, ঠিকানা জানা যে কেউ খুলতে পারেন। প্রকাশের সময়ের আগে পেজে কাউন্টডাউন দেখায়, তবে ওয়েবসাইটটিকে গোপন রেকর্ড হিসেবে ধরবেন না।'] },
    { h: 'অন্যান্য সেবা', p: ['ওয়েবসাইটটি নিচের সেবাগুলো ব্যবহার করে; আপনার ব্রাউজার এগুলোর সাথে যোগাযোগ করলে তারা নিজ নিজ গোপনীয়তা নীতি অনুযায়ী আপনার আইপি ঠিকানা দেখতে পারে:'], li: [
      'গিটহাব পেজেস, যেখানে ওয়েবসাইট ও ফলাফলের ফাইল রাখা হয়।',
      'গুগল ফন্টস, ওয়েবসাইটের ফন্টের জন্য।',
      'গুগল ম্যাপস, যোগাযোগ পেজের মানচিত্রের জন্য।',
      'গুগল ফায়ারবেস, ভিজিট কাউন্টারের জন্য।',
      'ফেসবুক, শুধু আপনি বিদ্যালয়ের ফেসবুক পেজ খুললে।',
    ] },
    { h: 'সংশোধন ও অপসারণ', p: [`আপনার বা আপনার সন্তানের তথ্যে ভুল থাকলে, বা প্রকাশিত কোনো তথ্য নিয়ে আপত্তি থাকলে, ${name}-এর সাথে যোগাযোগ করুন। প্রয়োজন অনুযায়ী বিদ্যালয় তথ্য সংশোধন বা অপসারণ করবে।`] },
    { h: 'পরিবর্তন', p: ['বিদ্যালয় এই নীতি হালনাগাদ করতে পারে। নিচের তারিখটি সর্বশেষ সংস্করণ নির্দেশ করে।'] },
  ],
})

export function Privacy() {
  const { t, pick, lang } = useT()
  const name = pick(SCHOOL.name)
  return (
    <div className="info-page">
      <PageHero icon="lock" title={t('privacy')}
        intro={lang === 'bn' ? 'কোন তথ্য প্রকাশ করা হয়, কোনটি হয় না, এবং ওয়েবসাইট কী সংগ্রহ করে।' : 'What is published, what is not, and what this website collects.'} />
      <Sections items={PRIVACY(name)[lang === 'bn' ? 'bn' : 'en']} />
      <Updated />
      <ContactLine />
    </div>
  )
}
