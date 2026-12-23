// Exact publish time, in Bangladesh time, written the way people read it:
//   en: "Thursday, 24 December 2026 at 11:00 AM"
//   bn: "বৃহস্পতিবার, ২৪ ডিসেম্বর ২০২৬, সকাল ১১:০০টা"
import { toBnDigits } from './i18n.js'

const TZ = 'Asia/Dhaka'

// Bangla time of day for an hour 0-23 (সকাল, দুপুর, বিকেল, সন্ধ্যা, রাত).
function bnPeriod(h) {
  if (h >= 4 && h < 12) return 'সকাল'
  if (h >= 12 && h < 15) return 'দুপুর'
  if (h >= 15 && h < 18) return 'বিকেল'
  if (h >= 18 && h < 20) return 'সন্ধ্যা'
  return 'রাত'
}

export function formatPublishTime(iso, lang) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ, hour: 'numeric', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(d).map((p) => [p.type, p.value]))
  const h = Number(parts.hour)
  const h12 = h % 12 || 12
  const time = `${h12}:${parts.minute}`
  if (lang === 'bn') {
    const date = d.toLocaleDateString('bn-BD', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
      .replace(/,(?=\s*[০-৯]{4}$)/, '') // "২৪ ডিসেম্বর, ২০২৬" -> "২৪ ডিসেম্বর ২০২৬"
    return `${date}, ${bnPeriod(h)} ${toBnDigits(time)}টা`
  }
  const date = d.toLocaleDateString('en-GB', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  return `${date} at ${time} ${h < 12 ? 'AM' : 'PM'}`
}
