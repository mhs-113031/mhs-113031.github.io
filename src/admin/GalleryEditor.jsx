// Admin: photo gallery (public/gallery/gallery.json + photos in public/gallery/photos/<album>/).
// Changes (new albums, photos, captions, deletions) collect here and go to the website together
// as one commit when you press Publish. New photos are shrunk in the browser before upload.
import { useEffect, useMemo, useState } from 'react'
import Icon from '../Icon.jsx'
import Beta from '../Beta.jsx'
import Confirm from './Confirm.jsx'
import { readJson, commitFiles, jsonBase64, actionsUrl } from './github.js'
import { shrinkImage } from './images.js'
import { GALLERY_PATH, albumsOf } from '../gallery.js'
import './pagesEditor.css'
import './galleryEditor.css'

const newId = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' })
const MAX_NEW = 60 // photos per publish

const b64 = (dataUrl) => dataUrl.slice(dataUrl.indexOf(',') + 1)
const strip = (albums) => ({
  albums: albums.map((a) => ({ id: a.id, title: a.title, date: a.date,
    photos: a.photos.map(({ id, src, thumb, w, h, caption }) => ({ id, src, thumb, w, h, caption })) })),
})
const imgSrc = (p) => p.pending?.thumb || `../${p.thumb || p.src}`

function Pair({ label, value, onChange }) {
  return (
    <div className="ge-pair">
      <label><small>{label} · English</small><input value={value?.en || ''} onChange={(e) => onChange({ ...value, en: e.target.value })} /></label>
      <label><small>{label} · বাংলা</small><input lang="bn" value={value?.bn || ''} onChange={(e) => onChange({ ...value, bn: e.target.value })} /></label>
    </div>
  )
}

export default function GalleryEditor() {
  const [remote, setRemote] = useState({ status: 'loading' })
  const [albums, setAlbums] = useState([])
  const [removed, setRemoved] = useState([]) // site files to delete on publish
  const [openId, setOpenId] = useState('')
  const [modal, setModal] = useState(null)
  const [busy, setBusy] = useState('')
  const [flash, setFlash] = useState(null)

  const apply = (file) => {
    setRemote({ status: 'ready', file })
    setAlbums(structuredClone(albumsOf(file?.data)))
    setRemoved([])
  }
  const load = () => {
    setRemote({ status: 'loading' }); setFlash(null)
    readJson(GALLERY_PATH).then(apply).catch((e) => setRemote({ status: 'error', error: e.message }))
  }
  useEffect(() => {
    let cancelled = false
    readJson(GALLERY_PATH).then((f) => !cancelled && apply(f)).catch((e) => !cancelled && setRemote({ status: 'error', error: e.message }))
    return () => { cancelled = true }
  }, [])

  const live = useMemo(() => JSON.stringify(strip(albumsOf(remote.file?.data))), [remote.file])
  const newCount = albums.reduce((n, a) => n + a.photos.filter((p) => p.pending).length, 0)
  const dirty = removed.length > 0 || newCount > 0 || JSON.stringify(strip(albums)) !== live
  useEffect(() => {
    if (!dirty) return
    const warn = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const album = albums.find((a) => a.id === openId)
  const setAlbum = (id, fn) => setAlbums((list) => list.map((a) => (a.id === id ? fn(a) : a)))
  const dropFiles = (photos) => setRemoved((r) => [...r, ...photos.filter((p) => !p.pending).flatMap((p) => [p.src, p.thumb]).filter(Boolean)])

  const addAlbum = () => {
    const id = newId('a')
    setAlbums((list) => [{ id, title: { en: '', bn: '' }, date: today(), photos: [] }, ...list])
    setOpenId(id)
  }
  const moveAlbum = (i, d) => setAlbums((list) => { const l = [...list]; [l[i], l[i + d]] = [l[i + d], l[i]]; return l })
  const movePhoto = (i, d) => setAlbum(openId, (a) => { const l = [...a.photos]; [l[i], l[i + d]] = [l[i + d], l[i]]; return { ...a, photos: l } })

  const addPhotos = async (e) => {
    const files = [...(e.target.files || [])]
    e.target.value = ''
    if (!files.length) return
    if (newCount + files.length > MAX_NEW) {
      setFlash({ kind: 'bad', text: `Up to ${MAX_NEW} new photos per publish. Publish these first, then add more.` })
      return
    }
    const id = openId
    const errors = []
    for (const [n, f] of files.entries()) {
      setBusy(`Preparing photo ${n + 1} of ${files.length}…`)
      try {
        const [full, thumb] = [await shrinkImage(f, 1600), await shrinkImage(f, 480, 0.78)]
        const pid = newId('p')
        const dir = `gallery/photos/${id}`
        setAlbum(id, (a) => ({ ...a, photos: [...a.photos, { id: pid, src: `${dir}/${pid}.jpg`, thumb: `${dir}/${pid}-t.jpg`,
          w: full.w, h: full.h, caption: { en: '', bn: '' }, pending: { full: full.url, thumb: thumb.url } }] }))
      } catch (x) { errors.push(x.message) }
    }
    setBusy('')
    setFlash(errors.length ? { kind: 'bad', text: errors.join(' ') } : null)
  }

  const publish = async () => {
    setBusy('Checking the website…')
    try {
      const now = await readJson(GALLERY_PATH)
      if ((now?.sha || null) !== (remote.file?.sha || null)) {
        setFlash({ kind: 'bad', text: 'Someone else changed the gallery meanwhile. Nothing was published. Press Reload to see their version (your unpublished changes will be lost).' })
        return
      }
      const changes = []
      for (const a of albums) for (const p of a.photos) {
        if (!p.pending) continue
        changes.push({ path: `public/${p.src}`, base64: b64(p.pending.full) }, { path: `public/${p.thumb}`, base64: b64(p.pending.thumb) })
      }
      for (const path of new Set(removed)) changes.push({ path: `public/${path}`, delete: true })
      const data = strip(albums)
      changes.push({ path: GALLERY_PATH, base64: jsonBase64(data) })
      setBusy(`Uploading ${newCount ? `${newCount} photo${newCount > 1 ? 's' : ''}` : 'changes'}…`)
      await commitFiles(changes, `Admin: update photo gallery${newCount ? ` (+${newCount} photo${newCount > 1 ? 's' : ''})` : ''}`)
      const fresh = await readJson(GALLERY_PATH)
      apply(fresh || { sha: null, data })
      setFlash({ kind: 'ok', text: 'Published. The website updates in about 1–2 minutes.', link: actionsUrl })
    } catch (e) {
      setFlash({ kind: 'bad', text: `Publish failed: ${e.message}. Your changes are still here; try again.` })
    } finally { setBusy(''); setModal(null) }
  }

  if (remote.status === 'loading') return <section className="card"><p className="muted">Loading from GitHub…</p></section>
  if (remote.status === 'error') return <section className="card"><p className="alert bad">Could not load: {remote.error}</p><button onClick={load}>Retry</button></section>

  return (
    <div className="ge">
      <section className="card pe-head">
        <div>
          <h2>Photo gallery<Beta /></h2>
          <p className="muted small">Albums of photos shown on the website’s Gallery page. The first photo is the album cover.</p>
        </div>
        <div className="a-row">
          <button className="secondary icon-btn" onClick={() => (dirty ? setModal('reload') : load())} title="Reload from GitHub" aria-label="Reload from GitHub"><Icon name="refresh" /></button>
          <a className="pe-view" href="../#gallery" target="_blank" rel="noreferrer"><Icon name="external" /> View gallery</a>
        </div>
      </section>

      {flash && (
        <p className={`alert ${flash.kind}`} role="status">
          {flash.text} {flash.link && <a href={flash.link} target="_blank" rel="noreferrer">Watch deploy <Icon name="external" /></a>}
          <button className="a-x" aria-label="Dismiss" onClick={() => setFlash(null)}>×</button>
        </p>
      )}
      {busy && <p className="alert" role="status">{busy}</p>}

      <section className="card pe-help">
        <Icon name="info" />
        <div className="small">
          <p>Photos are made smaller before upload (about 200–400 KB each), so phone photos are fine. Photos and captions are public.</p>
          <p className="pe-warn"><b>Children’s photos:</b> only publish photos of students when the school has permission from their guardians, and never add names with class and roll to a caption.</p>
        </div>
      </section>

      {!album ? (
        <>
          <div className="pe-foot"><button onClick={addAlbum}><Icon name="plus" /> New album</button></div>
          {!albums.length && <section className="card"><p className="muted">No albums yet.</p></section>}
          <ul className="ge-albums">
            {albums.map((a, i) => (
              <li key={a.id} className="card ge-album">
                <button className="ge-cover" onClick={() => setOpenId(a.id)} aria-label={`Open ${a.title.en || 'album'}`}>
                  {a.photos[0] ? <img src={imgSrc(a.photos[0])} alt="" /> : <Icon name="camera" />}
                </button>
                <div className="ge-album-text">
                  <b>{a.title.en || a.title.bn || <span className="muted">Untitled album</span>}</b>
                  <small className="muted">{a.date} · {a.photos.length} photo{a.photos.length === 1 ? '' : 's'}
                    {a.photos.some((p) => p.pending) && ' · new photos not published'}
                    {!a.photos.length && ' · hidden until it has photos'}</small>
                </div>
                <div className="pe-sec-btns">
                  <button className="secondary icon-btn" disabled={i === 0} onClick={() => moveAlbum(i, -1)} aria-label="Move up" title="Move up"><Icon name="up" /></button>
                  <button className="secondary icon-btn" disabled={i === albums.length - 1} onClick={() => moveAlbum(i, 1)} aria-label="Move down" title="Move down"><Icon name="down" /></button>
                  <button className="secondary" onClick={() => setOpenId(a.id)}><Icon name="edit" /> Open</button>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <button className="link-btn ge-back" onClick={() => setOpenId('')}><Icon name="back" /> All albums</button>
          <section className="card ge-fields">
            <Pair label="Album title" value={album.title} onChange={(v) => setAlbum(album.id, (a) => ({ ...a, title: v }))} />
            <label className="ge-date"><small>Date</small>
              <input type="date" value={album.date || ''} onChange={(e) => setAlbum(album.id, (a) => ({ ...a, date: e.target.value }))} />
            </label>
            <div className="a-row">
              <label className={`button ge-add ${busy ? 'disabled' : ''}`}>
                <Icon name="upload" /> Add photos
                <input type="file" accept="image/*" multiple hidden disabled={!!busy} onChange={addPhotos} />
              </label>
              <button className="danger-outline" onClick={() => setModal({ deleteAlbum: album.id })}><Icon name="trash" /> Delete album</button>
            </div>
          </section>
          {!album.photos.length && <section className="card"><p className="muted">No photos in this album yet. Press <b>Add photos</b>.</p></section>}
          <ul className="ge-photos">
            {album.photos.map((p, i) => (
              <li key={p.id} className="card ge-photo">
                <div className="ge-photo-img">
                  <img src={imgSrc(p)} alt="" />
                  {i === 0 && <span className="ge-tag">Cover</span>}
                  {p.pending && <span className="ge-tag new">New</span>}
                </div>
                <Pair label="Caption" value={p.caption} onChange={(v) => setAlbum(album.id, (a) => ({ ...a, photos: a.photos.map((x) => (x.id === p.id ? { ...x, caption: v } : x)) }))} />
                <div className="pe-sec-btns">
                  <button className="secondary icon-btn" disabled={i === 0} onClick={() => movePhoto(i, -1)} aria-label="Move earlier" title="Move earlier"><Icon name="back" /></button>
                  <button className="secondary icon-btn" disabled={i === album.photos.length - 1} onClick={() => movePhoto(i, 1)} aria-label="Move later" title="Move later"><Icon name="next" /></button>
                  {i > 0 && <button className="secondary" onClick={() => setAlbum(album.id, (a) => ({ ...a, photos: [p, ...a.photos.filter((x) => x.id !== p.id)] }))}>Make cover</button>}
                  <button className="danger-outline icon-btn" onClick={() => { dropFiles([p]); setAlbum(album.id, (a) => ({ ...a, photos: a.photos.filter((x) => x.id !== p.id) })) }}
                    aria-label="Delete photo" title="Delete photo"><Icon name="trash" /></button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {dirty && (
        <div className="a-publishbar">
          <span><b>Unpublished changes</b>{newCount > 0 && ` · ${newCount} new photo${newCount > 1 ? 's' : ''}`} · kept only while this tab is open</span>
          <div className="a-row">
            <button className="secondary" disabled={!!busy} onClick={() => setModal('discard')}>Discard</button>
            <button disabled={!!busy} onClick={() => setModal('publish')}><Icon name="upload" /> Publish to site</button>
          </div>
        </div>
      )}

      {modal === 'publish' && (
        <Confirm title="Publish the gallery?" confirmLabel="Publish now" busy={!!busy} onConfirm={publish} onCancel={() => setModal(null)}>
          <p>The gallery on the website changes within about 1–2 minutes{newCount ? `, with ${newCount} new photo${newCount > 1 ? 's' : ''}` : ''}.</p>
        </Confirm>
      )}
      {(modal === 'discard' || modal === 'reload') && (
        <Confirm title="Discard your changes?" confirmLabel="Discard" danger onConfirm={() => { setModal(null); setOpenId(''); load() }} onCancel={() => setModal(null)}>
          <p>New photos and edits that are not published will be lost. The website is not affected.</p>
        </Confirm>
      )}
      {modal?.deleteAlbum && (
        <Confirm title="Delete this album?" confirmLabel="Delete album" danger
          onConfirm={() => {
            const a = albums.find((x) => x.id === modal.deleteAlbum)
            if (a) dropFiles(a.photos)
            setAlbums((list) => list.filter((x) => x.id !== modal.deleteAlbum))
            setOpenId(''); setModal(null)
          }} onCancel={() => setModal(null)}>
          <p>The album and all its photos are removed when you publish.</p>
        </Confirm>
      )}
    </div>
  )
}

