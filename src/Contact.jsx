import { useState } from 'react'
import { SCHOOL } from './config.js'
import { useT, formatPhone } from './i18n.js'
import Icon from './Icon.jsx'

const FbIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.23 2.68.23v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07z"/></svg>
)

const fbHandle = (url) => url.replace(/^https?:\/\/(www\.)?facebook\.com\//, '').replace(/\/$/, '')

export default function Contact() {
  const { t, pick, num } = useT()
  const [copied, setCopied] = useState(null) // 'phone' | 'email' | null
  const phone = SCHOOL.contact
  const email = SCHOOL.email
  // Map search for the school (no API key needed).
  const mapQuery = encodeURIComponent(`${SCHOOL.name.en}, ${SCHOOL.address?.en || ''}, Bangladesh`)

  const copy = async (what, text) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(what)
      setTimeout(() => setCopied((c) => (c === what ? null : c)), 1800)
    } catch { /* clipboard blocked */ }
  }

  const facts = [
    SCHOOL.established && [t('statEst'), num(SCHOOL.established)],
    SCHOOL.eiin && ['EIIN', num(SCHOOL.eiin)],
    SCHOOL.schoolCode && [t('schoolCode'), num(SCHOOL.schoolCode)],
    SCHOOL.centreCode && [t('centreCode'), num(SCHOOL.centreCode)],
  ].filter(Boolean)

  return (
    <div className="contact2">
      <section className="c-hero">
        <img className="c-hero-logo" src="./logo-192.png" alt="" width="84" height="84" />
        <div>
          <h2>{t('contactTitle')}</h2>
          <p>{t('contactIntro', { school: pick(SCHOOL.name) })}</p>
        </div>
      </section>

      <div className="c-actions">
        {phone && (
          <div className="c-card c-phone">
            <span className="c-icon" aria-hidden><Icon name="phone" /></span>
            <small>{t('adminContact')}</small>
            <b className="c-big">{num(formatPhone(phone))}</b>
            <div className="c-btns">
              <a className="btn btn-green" href={`tel:${phone}`}><Icon name="phone" /> {t('callNow')}</a>
              <button type="button" className={`secondary c-copy ${copied === 'phone' ? 'done' : ''}`} onClick={() => copy('phone', phone)}
                aria-label={t('copyNumber')} title={copied === 'phone' ? t('numberCopied') : t('copyNumber')}>
                <Icon name={copied === 'phone' ? 'check' : 'copy'} />
              </button>
              <span className="sr-only" role="status">{copied === 'phone' ? t('numberCopied') : ''}</span>
            </div>
          </div>
        )}
        {email && (
          <div className="c-card c-email">
            <span className="c-icon" aria-hidden><Icon name="email" /></span>
            <small>{t('email')}</small>
            <b className="c-big c-mail">{email.split('@')[0]}@<wbr />{email.split('@').slice(1).join('@')}</b>
            <div className="c-btns">
              <a className="btn btn-green" href={`mailto:${email}`}><Icon name="email" /> {t('sendEmail')}</a>
              <button type="button" className={`secondary c-copy ${copied === 'email' ? 'done' : ''}`} onClick={() => copy('email', email)}
                aria-label={t('copyEmail')} title={copied === 'email' ? t('emailCopied') : t('copyEmail')}>
                <Icon name={copied === 'email' ? 'check' : 'copy'} />
              </button>
              <span className="sr-only" role="status">{copied === 'email' ? t('emailCopied') : ''}</span>
            </div>
          </div>
        )}
        {SCHOOL.facebook && (
          <a className="c-card c-fb" href={SCHOOL.facebook} target="_blank" rel="noopener noreferrer">
            <span className="c-icon" aria-hidden><FbIcon /></span>
            <small>{t('facebook')}</small>
            <b className="c-big c-mail">facebook.com/<wbr />{fbHandle(SCHOOL.facebook)}</b>
            <span className="c-link">{t('fbVisit')} <Icon name="external" /></span>
          </a>
        )}
      </div>

      <section className="c-card c-place">
        <div className="c-place-text">
          <span className="c-icon" aria-hidden><Icon name="location" /></span>
          <small>{t('address')}</small>
          <b className="c-big">{pick(SCHOOL.name)}</b>
          {SCHOOL.postOffice && <span>{t('postOffice')}: {pick(SCHOOL.postOffice)}</span>}
          {SCHOOL.address && <span>{pick(SCHOOL.address)}</span>}
          <a className="btn btn-green" href={`https://www.google.com/maps/search/?api=1&query=${mapQuery}`}
            target="_blank" rel="noopener noreferrer"><Icon name="map" /> {t('openMap')}</a>
          {facts.length > 0 && (
            <dl className="c-facts">
              {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
          )}
        </div>
        <iframe className="c-map" title={t('mapTitle')} loading="lazy" referrerPolicy="no-referrer-when-downgrade"
          src={`https://www.google.com/maps?q=${mapQuery}&output=embed`} />
      </section>

      <section className="c-card c-help">
        <span className="c-icon" aria-hidden><Icon name="help" /></span>
        <div>
          <b>{t('helpTitle')}</b>
          <p className="muted">{t('helpText')}</p>
        </div>
      </section>
    </div>
  )
}
