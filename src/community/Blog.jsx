// Blog: #blog (school posts and the students' corner), #blog/<id> (one post).
// Post text is rich text (a safe subset, see richText.js) or older plain text; never raw HTML.
import { createElement, Fragment, useMemo, useState } from 'react'
import Icon from '../Icon.jsx'
import { ENABLED } from './firebase.js'
import { usePublished } from './blog.js'
import { useSession } from './session.js'
import { parseBody } from '../pages.js'
import { isHtml, richTree, plainText, VOID_TAGS } from './richText.js'
import { useS } from './strings.js'
import Beta from '../Beta.jsx'
import { SCHOOL } from '../config.js'
import { useT } from '../i18n.js'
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

const excerpt = (text, n = 170) => {
  const t = plainText(text).replace(/^\s*[-•*]\s+/gm, '').replace(/\s+/g, ' ').trim()
  return t.length > n ? `${t.slice(0, n).replace(/\s\S*$/, '')}…` : t
}
// About 200 words a minute (Bangla words are counted the same way).
const minutes = (text) => Math.max(1, Math.round(plainText(text).split(/\s+/).filter(Boolean).length / 200))

function Avatar({ p }) {
  if (p.area !== 'student') return <img className="bl-avatar" src="./logo-192.png" alt="" width="36" height="36" />
  return <span className="bl-avatar" aria-hidden>{(p.author || '?').trim().charAt(0)}</span>
}

function Byline({ p, big }) {
  const { s, date, num } = useS()
  const who = p.area === 'student' ? p.author : (p.author || s('schoolAuthor'))
  const cls = p.area === 'student' && p.authorClass ? (p.authorClass === 'ex' ? s('exStudent') : s('classN', { c: num(p.authorClass) })) : ''
  return (
    <div className={`bl-byline ${big ? 'big' : ''}`}>
      <Avatar p={p} />
      <div>
        <b>{who}{cls && <span className="muted"> · {cls}</span>}</b>
        <small className="muted">{date(p.publishedAt)} · {s('minRead', { n: num(minutes(p.body)) })}</small>
      </div>
    </div>
  )
}

const Chip = ({ p }) => {
  const { s } = useS()
  return <span className={`bl-chip ${p.area === 'student' ? 'student' : ''}`}>{s(p.area === 'student' ? 'studentBlog' : 'schoolBlog')}</span>
}

function Card({ p, featured }) {
  return (
    <a className={`bl-card ${featured ? 'featured' : ''} ${p.cover ? '' : 'no-cover'}`} href={`#blog/${encodeURIComponent(p.id)}`}>
      {p.cover ? <img className="bl-card-img" src={`./${p.cover}`} alt="" loading={featured ? 'eager' : 'lazy'} />
        : <span className="bl-card-img bl-placeholder" aria-hidden><Icon name={p.area === 'student' ? 'edit' : 'school'} /></span>}
      <div className="bl-card-body">
        <Chip p={p} />
        <h3>{p.title}</h3>
        <p>{excerpt(p.body, featured ? 240 : 130)}</p>
        <Byline p={p} />
      </div>
    </a>
  )
}

function Share({ title }) {
  const { s } = useS()
  const [copied, setCopied] = useState(false)
  const url = window.location.href
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* clipboard blocked */ }
  }
  return (
    <div className="bl-share">
      <span className="muted">{s('share')}</span>
      <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer" aria-label="Facebook"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.23 2.68.23v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07z"/></svg></a>
      <a href={`https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"><Icon name="help" /></a>
      <button type="button" onClick={copy} aria-label={s('copyLink')} title={s('copyLink')}><Icon name={copied ? 'check' : 'link'} /></button>
      {copied && <small className="bl-copied" role="status">{s('linkCopied')}</small>}
    </div>
  )
}

function Article({ p, posts }) {
  const { s } = useS()
  const more = posts.filter((x) => x.id !== p.id).sort((a, b) => (a.area === p.area ? -1 : 0) - (b.area === p.area ? -1 : 0)).slice(0, 3)
  return (
    <div className="bl-article-page">
      <a className="bl-back" href="#blog"><Icon name="back" /> {s('backToBlog')}</a>
      <article className="bl-article">
        <header className="bl-article-head">
          <Chip p={p} />
          <h1>{p.title}</h1>
          <Byline p={p} big />
        </header>
        {p.cover && <img className="bl-article-cover" src={`./${p.cover}`} alt="" />}
        <div className="bl-prose cm-text"><PostBody text={p.body} /></div>
        <footer className="bl-article-foot"><Share title={p.title} /></footer>
      </article>
      {more.length > 0 && (
        <section className="bl-more">
          <h2>{s('morePosts')}</h2>
          <div className="bl-grid">{more.map((x) => <Card key={x.id} p={x} />)}</div>
        </section>
      )}
    </div>
  )
}

export default function Blog({ post: postId = '' }) {
  const { s, num } = useS()
  const { pick } = useT()
  const { posts, error } = usePublished()
  const session = useSession()
  const [area, setArea] = useState(() => { try { return sessionStorage.getItem('blog-area') || 'all' } catch { return 'all' } })
  const [q, setQ] = useState('')
  const choose = (a) => { setArea(a); try { sessionStorage.setItem('blog-area', a) } catch { /* ignore */ } }
  const shown = useMemo(() => {
    const words = q.trim().toLowerCase()
    return (posts || []).filter((p) => (area === 'all' || (area === 'student' ? p.area === 'student' : p.area !== 'student'))
      && (!words || `${p.title} ${p.author || ''} ${plainText(p.body)}`.toLowerCase().includes(words)))
  }, [posts, area, q])

  if (!posts) return <section className="card" aria-busy="true"><div className="skeleton h" /><div className="skeleton" /><div className="skeleton short" /></section>

  if (postId) {
    const p = posts.find((x) => x.id === postId)
    if (!p) return <div className="bl-article-page"><a className="bl-back" href="#blog"><Icon name="back" /> {s('backToBlog')}</a><section className="card"><p className="muted">{error || s('notFound')}</p></section></div>
    return <Article p={p} posts={posts} />
  }

  const count = (a) => (a === 'all' ? posts.length : posts.filter((p) => (a === 'student' ? p.area === 'student' : p.area !== 'student')).length)
  const [first, ...others] = shown
  return (
    <div className="bl-page">
      <header className="bl-head">
        <div>
          <p className="bl-kicker">{pick(SCHOOL.name)}</p>
          <h1>{s('blog')} <Beta label={s('beta')} /></h1>
          <p className="muted">{s('blogIntro')}</p>
        </div>
        {ENABLED && <a className="bl-write" href={session ? '#account/write' : '#login'}><Icon name="edit" /> {s('writeForUs')}</a>}
      </header>
      <div className="bl-toolbar">
        <div className="bl-tabs" role="tablist">
          {[['all', 'allTab'], ['school', 'schoolBlog'], ['student', 'studentBlog']].map(([a, k]) => (
            <button key={a} role="tab" aria-selected={area === a} className={area === a ? 'on' : ''} onClick={() => choose(a)}>{s(k)} <small>{num(count(a))}</small></button>
          ))}
        </div>
        <label className="bl-search"><Icon name="search" /><input type="search" placeholder={s('searchPosts')} aria-label={s('searchPosts')} value={q} onChange={(e) => setQ(e.target.value)} /></label>
      </div>
      {error && <p className="alert bad">{error}</p>}
      {!shown.length ? (
        <section className="card bl-empty"><Icon name="edit" /><p className="muted">{q ? s('noResults') : s('noBlog')}</p></section>
      ) : (
        <>
          {!q && <Card p={first} featured />}
          <div className="bl-grid">{(q ? shown : others).map((p) => <Card key={p.id} p={p} />)}</div>
        </>
      )}
    </div>
  )
}
