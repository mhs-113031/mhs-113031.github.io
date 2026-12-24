// Admin: the blog. Review students' posts (approve, send back with a note, delete), write school
// posts, and edit or remove published posts. Posts live in Firebase; cover photos are uploaded
// to GitHub (public/blog/covers/) and appear after the website updates.
import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import Icon from '../Icon.jsx'
import Beta from '../Beta.jsx'
import Confirm from './Confirm.jsx'
import FirebaseGate from './FirebaseGate.jsx'
import { fbAdmin, classLabel, loadStudents } from './communityApi.js'
import { db, SERVER_TIME } from '../community/firebase.js'
import { list, checkPost, newPostId, cleanBody, TITLE_MAX } from '../community/blog.js'
import { plainToHtml } from '../community/richText.js'
import { isPresetCover } from '../community/covers.js'
import { parseBody } from '../pages.js'
import CoverPicker from '../community/CoverPicker.jsx'
import { PostBody } from '../community/Blog.jsx'
import { commitFiles } from './github.js'
import { shrinkImage, dataUrlBase64 } from './images.js'
import { SCHOOL } from '../config.js'
import './pagesEditor.css'
import './galleryEditor.css'
import './communityAdmin.css'
import '../community/community.css'

const when = (ms) => (ms ? new Date(ms).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dhaka' }) : '')
const LEN = { titleLen: 'Title: 3–150 characters.', bodyLen: 'Text: 20–20,000 characters.' }
const COVER_DIR = 'blog/covers'
const RichEditor = lazy(() => import('../community/RichEditor.jsx'))

function PostEditor({ initial, onSave, onCancel, withCover }) {
  const [p, setP] = useState(() => ({ title: '', author: SCHOOL.name?.en || '', ...initial, body: plainToHtml(initial.body || '', parseBody), cover: initial.cover || '' }))
  const [cover, setCover] = useState(null) // { url } new photo
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const pick = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try { setCover(await shrinkImage(f, 1600)); setErr('') } catch (x) { setErr(x.message) }
  }
  const save = async () => {
    const bad = checkPost(p.title, p.body)
    if (bad) { setErr(LEN[bad]); return }
    setBusy(true); setErr('')
    try { await onSave({ ...p, title: p.title.trim(), body: cleanBody(p.body), author: (p.author || '').trim() }, cover) } catch (x) { setErr(x.message); setBusy(false) }
  }
  return (
    <section className="card ge-fields">
      <label className="ge-date ba-wide"><small>Title</small><input maxLength={TITLE_MAX} value={p.title} onChange={(e) => setP({ ...p, title: e.target.value })} /></label>
      <div className="ge-date ba-wide"><small>Text</small>
        <Suspense fallback={<p className="muted">Loading editor…</p>}>
          <RichEditor value={p.body} onChange={(body) => setP((o) => ({ ...o, body }))} label="Post text" />
        </Suspense>
      </div>
      <label className="ge-date ba-wide"><small>Author shown on the post</small><input maxLength={60} value={p.author || ''} onChange={(e) => setP({ ...p, author: e.target.value })} /></label>
      <CoverPicker base="../" value={cover ? 'upload' : p.cover} onChange={(v) => { setCover(null); setP({ ...p, cover: v }) }}
        extra={withCover && (
          <label className={`cp-item ${cover || (p.cover && !isPresetCover(p.cover)) ? 'on' : ''}`}>
            <input type="file" accept="image/*" onChange={pick} />
            <span className="cp-thumb">{cover ? <img src={cover.url} alt="" /> : p.cover && !isPresetCover(p.cover) ? <img src={`../${p.cover}`} alt="" /> : <Icon name="upload" />}</span>
            <small>{cover || (p.cover && !isPresetCover(p.cover)) ? 'Your photo' : 'Upload a photo'}</small>
          </label>
        )} />
      {err && <p className="alert bad">{err}</p>}
      <div className="a-row ba-actions">
        <button className="secondary" onClick={onCancel}>Cancel</button>
        <button disabled={busy} onClick={save}><Icon name="upload" /> {busy ? 'Saving…' : 'Publish'}</button>
      </div>
    </section>
  )
}

function BlogPanel() {
  const [tab, setTab] = useState('review')
  const [pending, setPending] = useState(null)
  const [published, setPublished] = useState(null)
  const [students, setStudents] = useState({})
  const [err, setErr] = useState('')
  const [flash, setFlash] = useState('')
  const [editing, setEditing] = useState(null) // { kind: 'new' | 'published' | 'pending', post }
  const [modal, setModal] = useState(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    Promise.all([db('blog/pending', { auth: fbAdmin }), db('blog/published'), loadStudents()])
      .then(([pend, pub, st]) => {
        setErr('')
        setPending(Object.entries(pend || {}).flatMap(([uid, posts]) => list(posts).map((p) => ({ ...p, uid })))
          .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)))
        setPublished(list(pub).sort((a, b) => (b.publishedAt || 0) - (a.publishedAt || 0)))
        setStudents(Object.fromEntries(st.map((s) => [s.uid, s])))
      })
      .catch((e) => setErr(e.message))
  }, [])
  useEffect(() => { load() }, [load])

  const waiting = (pending || []).filter((p) => p.status !== 'rejected')

  const uploadCover = async (id, cover) => {
    const path = `${COVER_DIR}/${id}-${Date.now().toString(36)}.jpg`
    await commitFiles([{ path: `public/${path}`, base64: dataUrlBase64(cover.url) }], 'Admin: blog cover photo')
    return path
  }

  // Approve a student's post (possibly edited): publish it and remove it from the queue in one write.
  const approve = async (post, edited = post) => {
    const st = students[post.uid] || {}
    await db('', { method: 'PATCH', auth: fbAdmin, body: {
      [`blog/published/${post.id}`]: {
        title: edited.title, body: edited.body, area: 'student', author: (edited.author || st.name || 'Student').slice(0, 60),
        authorClass: st.role === 'ex' ? 'ex' : st.class || '', authorUid: post.uid, createdAt: post.createdAt || SERVER_TIME, publishedAt: SERVER_TIME,
        ...(isPresetCover(edited.cover) ? { cover: edited.cover } : {}),
      },
      [`blog/pending/${post.uid}/${post.id}`]: null,
    } })
    setFlash(`Published “${edited.title}”.`)
    setEditing(null); load()
  }
  const reject = async (post) => {
    setBusy(true)
    try {
      await db(`blog/pending/${post.uid}/${post.id}`, { method: 'PATCH', auth: fbAdmin, body: { status: 'rejected', note: note.trim().slice(0, 500) } })
      setFlash('Sent back to the student with your note.'); setModal(null); setNote(''); load()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  const removePending = async (post) => {
    setBusy(true)
    try { await db(`blog/pending/${post.uid}/${post.id}`, { method: 'DELETE', auth: fbAdmin }); setModal(null); load() } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  const removePublished = async (post) => {
    setBusy(true)
    try {
      await db(`blog/published/${post.id}`, { method: 'DELETE', auth: fbAdmin })
      if (post.cover?.startsWith(`${COVER_DIR}/`)) await commitFiles([{ path: `public/${post.cover}`, delete: true }], 'Admin: remove blog cover photo').catch(() => {})
      setFlash('Removed from the blog.'); setModal(null); load()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  const saveSchoolPost = async (post, cover, existing) => {
    const id = existing?.id || newPostId()
    const coverPath = cover ? await uploadCover(id, cover) : post.cover || ''
    await db(`blog/published/${id}`, { method: 'PUT', auth: fbAdmin, body: {
      title: post.title, body: post.body, area: existing?.area || 'school', author: post.author || '',
      ...(existing?.authorClass ? { authorClass: existing.authorClass } : {}), ...(existing?.authorUid ? { authorUid: existing.authorUid } : {}),
      ...(coverPath ? { cover: coverPath } : {}),
      createdAt: existing?.createdAt || SERVER_TIME, publishedAt: existing?.publishedAt || SERVER_TIME,
    } })
    setFlash(cover ? 'Published. The cover photo appears after the website updates (about 1–2 minutes).' : 'Published.')
    setEditing(null); load()
  }

  const author = (p) => students[p.uid]
  return (
    <div className="ge">
      <section className="card pe-head">
        <div>
          <h2>Blog<Beta /></h2>
          <p className="muted small">School posts and the students’ corner. Students’ posts appear only after you approve them.</p>
        </div>
        <div className="a-row">
          <button className="secondary icon-btn" onClick={load} title="Reload" aria-label="Reload"><Icon name="refresh" /></button>
          <a className="pe-view" href="../#blog" target="_blank" rel="noreferrer"><Icon name="external" /> View blog</a>
        </div>
      </section>
      {err && <p className="alert bad">{err}</p>}
      {flash && <p className="alert ok" role="status">{flash} <button className="a-x" aria-label="Dismiss" onClick={() => setFlash('')}>×</button></p>}

      {editing ? (
        <>
          <button className="link-btn ge-back" onClick={() => setEditing(null)}><Icon name="back" /> Back</button>
          <h3 className="ba-h">{editing.kind === 'new' ? 'New school post' : editing.kind === 'pending' ? `Edit and approve: ${editing.post.title}` : `Edit: ${editing.post.title}`}</h3>
          <PostEditor initial={editing.kind === 'pending' ? { ...editing.post, author: author(editing.post)?.name || '' } : editing.post}
            withCover={editing.kind !== 'pending'} onCancel={() => setEditing(null)}
            onSave={(post, cover) => (editing.kind === 'pending' ? approve(editing.post, post) : saveSchoolPost(post, cover, editing.kind === 'published' ? editing.post : null))} />
        </>
      ) : (
        <>
          <div className="st-tools">
            <div className="re-seg" role="tablist">
              {[['review', `To review (${waiting.length})`], ['returned', 'Sent back'], ['published', 'Published']].map(([id, label]) => (
                <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>
              ))}
            </div>
            <button onClick={() => setEditing({ kind: 'new', post: {} })}><Icon name="plus" /> New school post</button>
          </div>

          {!pending || !published ? <section className="card"><p className="muted">Loading…</p></section>
            : tab === 'published' ? (
              !published.length ? <section className="card"><p className="muted">Nothing published yet.</p></section> : (
                <ul className="st-list">
                  {published.map((p) => (
                    <li key={p.id} className="card st-item">
                      <div className="st-main">
                        <b>{p.title}</b> <span className={`st-badge ${p.area === 'student' ? 'wait' : 'ok'}`}>{p.area === 'student' ? 'Student' : 'School'}</span>
                        <small className="muted">{p.author} · {when(p.publishedAt)}</small>
                      </div>
                      <div className="pe-sec-btns">
                        <a className="pe-view" href={`../#blog/${p.id}`} target="_blank" rel="noreferrer">View</a>
                        <button className="secondary" onClick={() => setEditing({ kind: 'published', post: p })}><Icon name="edit" /> Edit</button>
                        <button className="danger-outline icon-btn" onClick={() => setModal({ removePublished: p })} title="Remove from blog" aria-label="Remove from blog"><Icon name="trash" /></button>
                      </div>
                    </li>
                  ))}
                </ul>
              )
            ) : (() => {
              const items = (pending || []).filter((p) => (tab === 'returned' ? p.status === 'rejected' : p.status !== 'rejected'))
              if (!items.length) return <section className="card"><p className="muted">{tab === 'review' ? 'No posts are waiting for review.' : 'No posts were sent back.'}</p></section>
              return (
                <ul className="st-list">
                  {items.map((p) => {
                    const st = author(p)
                    return (
                      <li key={`${p.uid}/${p.id}`} className="card ba-review">
                        <header>
                          {p.cover && <img className="ba-review-cover" src={`../${p.cover}`} alt="" />}
                          <h3>{p.title}</h3>
                          <small className="muted">{st ? `${st.name} (@${st.username}) · ${classLabel(st)}${st.verified ? '' : ' · NOT VERIFIED'}` : 'Account removed'} · {when(p.updatedAt || p.createdAt)}</small>
                          {p.note && <p className="small"><b>Your note:</b> {p.note}</p>}
                        </header>
                        <div className="ba-text cm-text"><PostBody text={p.body} /></div>
                        <div className="a-row ba-actions">
                          <button className="danger-outline" onClick={() => setModal({ removePending: p })}><Icon name="trash" /> Delete</button>
                          {tab === 'review' && <button className="secondary" onClick={() => { setNote(''); setModal({ reject: p }) }}>Send back</button>}
                          <button className="secondary" onClick={() => setEditing({ kind: 'pending', post: p })}><Icon name="edit" /> Edit, then approve</button>
                          {tab === 'review' && <button onClick={() => approve(p).catch((e) => setErr(e.message))}><Icon name="check" /> Approve</button>}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )
            })()}
        </>
      )}

      {modal?.reject && (
        <Confirm title="Send this post back?" confirmLabel="Send back" busy={busy} onConfirm={() => reject(modal.reject)} onCancel={() => setModal(null)}>
          <p>The student sees it as “Not accepted” with your note, and can edit it and send it again.</p>
          <label className="ge-date ba-wide"><small>Note for the student</small>
            <textarea rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        </Confirm>
      )}
      {modal?.removePending && (
        <Confirm title="Delete this post?" confirmLabel="Delete" danger busy={busy} onConfirm={() => removePending(modal.removePending)} onCancel={() => setModal(null)}>
          <p><b>{modal.removePending.title}</b> is deleted for good. The student is not told.</p>
        </Confirm>
      )}
      {modal?.removePublished && (
        <Confirm title="Remove from the blog?" confirmLabel="Remove" danger busy={busy} onConfirm={() => removePublished(modal.removePublished)} onCancel={() => setModal(null)}>
          <p><b>{modal.removePublished.title}</b> disappears from the blog at once.</p>
        </Confirm>
      )}
    </div>
  )
}

export default function BlogAdmin() {
  return <FirebaseGate><BlogPanel /></FirebaseGate>
}
