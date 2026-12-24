// Photo gallery (#gallery = albums, #gallery/<album> = one album, with a full-screen viewer).
import { useCallback, useEffect, useRef, useState } from 'react'
import { useT } from './i18n.js'
import Icon from './Icon.jsx'
import { useGallery } from './gallery.js'
import { textOf } from './pages.js'
import Beta from './Beta.jsx'
import './gallery.css'

const L = {
  en: { title: 'Photo Gallery', intro: 'Moments from school life.', empty: 'No photos yet.', photos: '{n} photos', photo: '1 photo',
    all: 'All albums', notFound: 'This album was not found.', close: 'Close', prev: 'Previous photo', next: 'Next photo' },
  bn: { title: 'ফটো গ্যালারি', intro: 'বিদ্যালয় জীবনের মুহূর্ত।', empty: 'এখনো কোনো ছবি নেই।', photos: '{n}টি ছবি', photo: '১টি ছবি',
    all: 'সব অ্যালবাম', notFound: 'অ্যালবামটি পাওয়া যায়নি।', close: 'বন্ধ করুন', prev: 'আগের ছবি', next: 'পরের ছবি' },
}

function useL() {
  const { lang, num, locale } = useT()
  const d = L[lang] || L.en
  const s = (k, n) => d[k].replace('{n}', num(n))
  const date = (iso) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }) : '')
  return { s, lang, date }
}

function Viewer({ photos, index, onIndex, onClose }) {
  const { s, lang } = useL()
  const p = photos[index]
  const box = useRef(null)
  const touch = useRef(null)
  const go = useCallback((d) => onIndex((index + d + photos.length) % photos.length), [index, photos.length, onIndex])
  useEffect(() => {
    const key = (e) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === 'ArrowRight') go(1)
    }
    document.addEventListener('keydown', key)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    box.current?.focus()
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = prev }
  }, [go, onClose])
  // Preload the neighbours so next/previous is instant.
  useEffect(() => {
    for (const d of [-1, 1]) { const n = photos[(index + d + photos.length) % photos.length]; if (n) new Image().src = `./${n.src}` }
  }, [index, photos])
  const caption = textOf(p.caption, lang)
  return (
    <div className="gv" role="dialog" aria-modal="true" aria-label={caption || s('title')} tabIndex={-1} ref={box}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX }}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - (touch.current ?? 0)
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1)
        touch.current = null
      }}>
      <button className="gv-btn gv-close" onClick={onClose} aria-label={s('close')}><Icon name="close" /></button>
      {photos.length > 1 && <button className="gv-btn gv-prev" onClick={() => go(-1)} aria-label={s('prev')}><Icon name="back" /></button>}
      <figure className="gv-fig" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
        <img key={p.id} src={`./${p.src}`} alt={caption} width={p.w} height={p.h} />
        <figcaption>{caption && <span>{caption}</span>}<small>{index + 1} / {photos.length}</small></figcaption>
      </figure>
      {photos.length > 1 && <button className="gv-btn gv-next" onClick={() => go(1)} aria-label={s('next')}><Icon name="next" /></button>}
    </div>
  )
}

function Hero({ title, intro }) {
  const { lang } = useL()
  return (
    <section className="c-hero info-hero">
      <span className="info-hero-icon" aria-hidden><Icon name="camera" /></span>
      <div><h2>{title}<Beta label={lang === 'bn' ? 'বেটা' : 'Beta'} /></h2>{intro && <p>{intro}</p>}</div>
    </section>
  )
}

export default function Gallery({ album: albumId = '' }) {
  const { s, lang, date } = useL()
  const albums = useGallery()
  const [open, setOpen] = useState(-1)

  if (!albums) return <section className="card" aria-busy="true"><div className="skeleton h" /><div className="skeleton" /></section>
  const shown = albums.filter((a) => a.photos.length)

  if (albumId) {
    const a = albums.find((x) => x.id === albumId)
    return (
      <div className="info-page">
        <a className="g-back" href="#gallery"><Icon name="back" /> {s('all')}</a>
        {!a ? <section className="card"><p className="muted">{s('notFound')}</p></section> : (
          <>
            <section className="card g-album-head">
              <h2>{textOf(a.title, lang)}</h2>
              <p className="muted">{[date(a.date), a.photos.length === 1 ? s('photo') : s('photos', a.photos.length)].filter(Boolean).join(' · ')}</p>
            </section>
            <ul className="g-grid">
              {a.photos.map((p, i) => (
                <li key={p.id}>
                  <button className="g-thumb" onClick={() => setOpen(i)} aria-label={textOf(p.caption, lang) || `${i + 1}`}>
                    <img src={`./${p.thumb || p.src}`} alt="" loading="lazy" />
                  </button>
                </li>
              ))}
            </ul>
            {open >= 0 && a.photos[open] && <Viewer photos={a.photos} index={open} onIndex={setOpen} onClose={() => setOpen(-1)} />}
          </>
        )}
      </div>
    )
  }

  return (
    <div className="info-page">
      <Hero title={s('title')} intro={s('intro')} />
      {!shown.length ? <section className="card"><p className="muted">{s('empty')}</p></section> : (
        <ul className="g-albums">
          {shown.map((a) => (
            <li key={a.id}>
              <a className="g-album" href={`#gallery/${encodeURIComponent(a.id)}`}>
                <img src={`./${a.photos[0].thumb || a.photos[0].src}`} alt="" loading="lazy" />
                <span className="g-album-text">
                  <b>{textOf(a.title, lang)}</b>
                  <small>{[date(a.date), a.photos.length === 1 ? s('photo') : s('photos', a.photos.length)].filter(Boolean).join(' · ')}</small>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
