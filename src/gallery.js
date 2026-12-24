// Photo gallery data: public/gallery/gallery.json (edited in the admin panel: Gallery).
//
// { "albums": [ { "id": "a1x2", "title": { "en": "", "bn": "" }, "date": "2026-12-24",
//     "photos": [ { "id": "p9z", "src": "gallery/photos/a1x2/p9z.jpg", "thumb": "gallery/photos/a1x2/p9z-t.jpg",
//                   "w": 1600, "h": 1067, "caption": { "en": "", "bn": "" } } ] } ] }
//
// The first photo of an album is its cover. Paths are relative to the site root.
import { useEffect, useState } from 'react'

export const GALLERY_PATH = 'public/gallery/gallery.json'
export const PHOTO_ROOT = 'public/gallery/photos'

export const albumsOf = (data) => (Array.isArray(data?.albums) ? data.albums : [])
  .filter((a) => a && typeof a.id === 'string')
  .map((a) => ({ ...a, photos: Array.isArray(a.photos) ? a.photos.filter((p) => p && typeof p.src === 'string') : [] }))

let cache = null
// -> albums (array), or null while loading. Missing or broken file: no albums.
export function useGallery() {
  const [albums, setAlbums] = useState(cache)
  useEffect(() => {
    if (cache) return
    let cancelled = false
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 8000)
    fetch(`./gallery/gallery.json?t=${Date.now()}`, { cache: 'no-store', signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((data) => {
        clearTimeout(timer)
        cache = albumsOf(data)
        if (!cancelled) setAlbums(cache)
      })
    return () => { cancelled = true }
  }, [])
  return albums
}
