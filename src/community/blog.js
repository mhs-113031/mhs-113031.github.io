// Blog posts in the Firebase database (see firebase.js for the layout).
// Published: { title, body, area: 'school' | 'student', author, authorClass?, authorUid?, cover?, createdAt, publishedAt }
// Pending (a student's, waiting for review): { title, body, status: 'pending' | 'rejected', note?, createdAt, updatedAt? }
import { useEffect, useState } from 'react'
import { db, ENABLED, SERVER_TIME } from './firebase.js'

export const TITLE_MAX = 150
export const BODY_MAX = 20000
export const checkPost = (title, body) => (title.trim().length < 3 || title.trim().length > TITLE_MAX ? 'titleLen'
  : body.trim().length < 20 || body.trim().length > BODY_MAX ? 'bodyLen' : '')

export const list = (obj) => Object.entries(obj || {})
  .filter(([, p]) => p && typeof p === 'object' && typeof p.title === 'string')
  .map(([id, p]) => ({ ...p, id }))

export const newPostId = () => `${Date.now().toString(36)}${Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(36)).join('')}`

let cache = null
// Published posts, newest first. -> { posts, error } (posts null while loading)
export function usePublished() {
  const [state, setState] = useState(cache ? { posts: cache } : { posts: ENABLED ? null : [] })
  useEffect(() => {
    if (cache || !ENABLED) return
    let cancelled = false
    db('blog/published')
      .then((data) => { cache = list(data).sort((a, b) => (b.publishedAt || 0) - (a.publishedAt || 0)); if (!cancelled) setState({ posts: cache }) })
      .catch((e) => !cancelled && setState({ posts: [], error: e.message }))
    return () => { cancelled = true }
  }, [])
  return state
}
export const clearBlogCache = () => { cache = null }

// A student's own posts waiting for review.
export const myPending = async (store, uid) => list(await db(`blog/pending/${uid}`, { auth: store }))
  .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))

export async function savePending(store, uid, id, { title, body }, existing) {
  const post = { title: title.trim(), body: body.trim(), status: 'pending', createdAt: existing?.createdAt || SERVER_TIME,
    ...(existing ? { updatedAt: SERVER_TIME } : {}) }
  await db(`blog/pending/${uid}/${id}`, { method: 'PUT', auth: store, body: post })
}
export const deletePending = (store, uid, id) => db(`blog/pending/${uid}/${id}`, { method: 'DELETE', auth: store })
