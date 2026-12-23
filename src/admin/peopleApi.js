// GitHub file helpers for the Teachers & Staff editor (people.json and photos).
import { GITHUB } from '../config.js'
import { getToken, GitHubError, encodeBase64, decodeBase64 } from './github.js'
import { PEOPLE_PATH } from '../usePeople.js'

const repo = `https://api.github.com/repos/${GITHUB.owner}/${GITHUB.repo}`
export const PHOTO_DIR = 'public/people/photos'

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${repo}${path}`, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${getToken()}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  })
  if (res.status === 204) return null
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new GitHubError(res.status, json.message || `HTTP ${res.status}`)
  return json
}

// -> { sha, data } or null when the file does not exist yet
export async function readPeople() {
  try {
    const f = await api(`/contents/${PEOPLE_PATH}?ref=${GITHUB.branch}&t=${Date.now()}`)
    return { sha: f.sha, data: JSON.parse(decodeBase64(f.content)) }
  } catch (e) {
    if (e.status === 404) return null
    throw e
  }
}

export async function writePeople(data, sha, message) {
  const res = await api(`/contents/${PEOPLE_PATH}`, {
    method: 'PUT',
    body: { message, branch: GITHUB.branch, content: encodeBase64(JSON.stringify(data, null, 2) + '\n'), ...(sha ? { sha } : {}) },
  })
  return { sha: res.content.sha }
}

// Upload a photo (data: URL from the browser) as a new file. Returns its site path.
export async function uploadPhoto(dataUrl, name, message) {
  const path = `${PHOTO_DIR}/${name}`
  await api(`/contents/${path}`, {
    method: 'PUT',
    body: { message, branch: GITHUB.branch, content: dataUrl.slice(dataUrl.indexOf(',') + 1) },
  })
  return path.replace(/^public\//, '')
}

// Remove a photo that is no longer used (best effort).
export async function deletePhoto(sitePath, message) {
  if (!sitePath || !sitePath.startsWith('people/photos/')) return
  const path = `public/${sitePath}`
  try {
    const f = await api(`/contents/${path}?ref=${GITHUB.branch}`)
    await api(`/contents/${path}`, { method: 'DELETE', body: { message, sha: f.sha, branch: GITHUB.branch } })
  } catch { /* already gone */ }
}

// Square-crop and shrink an image file in the browser -> JPEG data: URL (about 30–80 KB).
export function resizePhoto(file, size = 480) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const s = Math.min(img.naturalWidth, img.naturalHeight)
      const sx = (img.naturalWidth - s) / 2
      // Portraits: keep the top part (faces), not the exact centre.
      const sy = img.naturalHeight > img.naturalWidth ? (img.naturalHeight - s) * 0.2 : (img.naturalHeight - s) / 2
      const c = document.createElement('canvas')
      c.width = c.height = Math.min(size, s)
      const ctx = c.getContext('2d')
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, c.width, c.height)
      ctx.drawImage(img, sx, sy, s, s, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/jpeg', 0.85))
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This file is not an image the browser can open.')) }
    img.src = url
  })
}
