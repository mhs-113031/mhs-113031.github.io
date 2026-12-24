// Blog: #blog (school posts and the students' corner), #blog/<id> (one post).
// Post text is rich text (a safe subset, see richText.js) or older plain text; never raw HTML.
import { createElement, Fragment, useState } from 'react'
import Icon from '../Icon.jsx'
import { ENABLED } from './firebase.js'
import { usePublished } from './blog.js'
import { useSession } from './session.js'
import { parseBody } from '../pages.js'
import { isHtml, richTree, plainText, VOID_TAGS } from './richText.js'
import { useS } from './strings.js'
import Beta from '../Beta.jsx'
import './community.css'

// A post's text: rich (a safe subset of HTML, see richText.js) or the older plain-text format.
// Built as React elements, never inserted as raw HTML.
function toReact(nodes, key = 'n') {
  return nodes.map((n, i) => {
    const k = `${key}-${i}`
    if (typeof n === 'string') return <Fragment key={k}>{n}</Fragment>
    if (VOID_TAGS.has(n.tag)) return createElement(n.tag, { key: k })
    const props = n.tag === 'a' ? { key: k, href: n.href, target: '_blank', rel: 'noopener noreferrer nofollow ugc' } : { key: k }
    return createElement(n.tag, props, ...toReact(n.children, k))
  })
}
export function PostBody({ text }) {
  if (isHtml(text)) return <>{toReact(richTree(text))}</>
  return parseBody(text || '').map((b, i) => (b.li
    ? <ul key={i}>{b.li.map((x, j) => <li key={j}>{x}</li>)}</ul>
    : <p key={i}>{b.p}</p>))
}

const excerpt = (text, n = 180) => {
  const t = plainText(text).replace(/^\s*[-•*]\s+/gm, '').replace(/\s+/g, ' ').trim()
  return t.length > n ? `${t.slice(0, n).replace(/\s\S*$/, '')}…` : t
}

function Byline({ p }) {
  const { s, date, num } = useS()
  return (
    <small className="muted cm-byline">
      {p.author && <>{s('by')} <b>{p.author}</b>{p.authorClass && ` · ${p.authorClass === 'ex' ? s('exStudent') : s('classN', { c: num(p.authorClass) })}`} · </>}
      {date(p.publishedAt)}
    </small>
  )
}

export default function Blog({ post: postId = '' }) {
  const { s } = useS()
  const { posts, error } = usePublished()
  const session = useSession()
  const [area, setArea] = useState(() => { try { return sessionStorage.getItem('blog-area') || 'school' } catch { return 'school' } })
  const pick = (a) => { setArea(a); try { sessionStorage.setItem('blog-area', a) } catch { /* ignore */ } }

  if (!posts) return <section className="card" aria-busy="true"><div className="skeleton h" /><div className="skeleton" /><div className="skeleton short" /></section>

  if (postId) {
    const p = posts.find((x) => x.id === postId)
    return (
      <div className="info-page cm-narrow">
        <a className="g-back cm-back" href="#blog"><Icon name="back" /> {s('allPosts')}</a>
        {!p ? <section className="card"><p className="muted">{error || s('notFound')}</p></section> : (
          <article className="card cm-article">
            {p.cover && <img className="cm-cover" src={`./${p.cover}`} alt="" />}
            <span className={`cm-area ${p.area}`}>{s(p.area === 'student' ? 'studentBlog' : 'schoolBlog')}</span>
            <h2>{p.title}</h2>
            <Byline p={p} />
            <div className="info-body cm-text"><PostBody text={p.body} /></div>
          </article>
        )}
      </div>
    )
  }

  const shown = posts.filter((p) => (area === 'student' ? p.area === 'student' : p.area !== 'student'))
  return (
    <div className="info-page">
      <section className="c-hero info-hero">
        <span className="info-hero-icon" aria-hidden><Icon name="edit" /></span>
        <div><h2>{s('blog')}<Beta label={s('beta')} /></h2><p>{s('blogIntro')}</p></div>
      </section>
      <div className="cm-tabs-row">
        <div className="cm-tabs" role="tablist">
          {[['school', 'schoolBlog'], ['student', 'studentBlog']].map(([a, k]) => (
            <button key={a} role="tab" aria-selected={area === a} className={area === a ? 'on' : ''} onClick={() => pick(a)}>{s(k)}</button>
          ))}
        </div>
        {ENABLED && area === 'student' && (
          <a className="cm-linkbtn" href={session ? '#account/write' : '#login'}><Icon name="edit" /> {s('writePost')}</a>
        )}
      </div>
      {error && <p className="alert bad">{error}</p>}
      {!shown.length ? <section className="card"><p className="muted">{s('noBlog')}</p></section> : (
        <ul className="cm-list">
          {shown.map((p) => (
            <li key={p.id}>
              <a className="card cm-item" href={`#blog/${encodeURIComponent(p.id)}`}>
                {p.cover && <img src={`./${p.cover}`} alt="" loading="lazy" />}
                <div>
                  <h3>{p.title}</h3>
                  <Byline p={p} />
                  <p>{excerpt(p.body)}</p>
                  <span className="cm-more">{s('readMore')} <Icon name="next" /></span>
                </div>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
