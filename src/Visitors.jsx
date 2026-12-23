import { useT } from './i18n.js'
import { useVisitors } from './visitors.js'

// "● 23 online · 12,450 visits" in the footer; nothing until the numbers are known.
export default function Visitors() {
  const { t, num } = useT()
  const { online, visits } = useVisitors()
  const show = (n) => num(n.toLocaleString('en-IN'))
  if (online === null && visits === null) return null
  return (
    <p className="footer-visitors">
      {online !== null && <span><i className="online-dot" aria-hidden="true" />{t('onlineNow', { n: show(online) })}</span>}
      {visits !== null && <span>{t(visits === 1 ? 'visitOne' : 'visitCount', { n: show(visits) })}</span>}
    </p>
  )
}
