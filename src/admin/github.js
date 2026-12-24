// Minimal GitHub Contents API client for the admin panel.
// The token is supplied by the admin at sign-in and kept in sessionStorage only.
import { GITHUB } from '../config.js'

const API = 'https://api.github.com'
const TOKEN_KEY = 'mhs-admin-token'

export const getToken = () => sessionStorage.getItem(TOKEN_KEY) || ''
export const setToken = (t) => sessionStorage.setItem(TOKEN_KEY, t)
export const clearToken = () => sessionStorage.removeItem(TOKEN_KEY)

export class GitHubError extends Error {
  constructor(status, message) { super(message); this.status = status }
}

async function gh(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${API}${path}`, {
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

// UTF-8 safe base64 (btoa/atob alone break on Bangla text)
export function encodeBase64(str) {
  const bytes = new TextEncoder().encode(str)
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}
export function decodeBase64(b64) {
  const bin = atob(b64.replace(/\s/g, ''))
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
}

const repoPath = `/repos/${GITHUB.owner}/${GITHUB.repo}`
// A result file: a full repo path (public/results/exam/2026/final/6.json) or an older result id ("exam").
export const resultPath = (idOrPath) => (idOrPath.startsWith('public/') ? idOrPath : `public/results/${idOrPath}.json`)
// The file of one class of a result (per-class results), or the result's single older file.
export const resultFile = (config, cls) => (config.dir && cls
  ? `public/results/${config.dir}/${encodeURIComponent(cls)}.json`
  : resultPath(config.id))

// Every file under public/results, in one request: { 'public/results/exam/2026/final/6.json': sha, … }
export async function listResultFiles() {
  const t = await gh(`${repoPath}/git/trees/${GITHUB.branch}?recursive=1&t=${Date.now()}`)
  return Object.fromEntries((t.tree || [])
    .filter((f) => f.type === 'blob' && f.path.startsWith('public/results/') && f.path.endsWith('.json'))
    .map((f) => [f.path, f.sha]))
}
// The class files of a per-class result (from listResultFiles): { '6': { path, sha }, … }
export const classFiles = (files, dir) => Object.fromEntries(Object.entries(files || {})
  .filter(([p]) => dir && p.startsWith(`public/results/${dir}/`) && !p.slice(`public/results/${dir}/`.length).includes('/'))
  .map(([p, sha]) => [decodeURIComponent(p.slice(`public/results/${dir}/`.length, -5)), { path: p, sha }]))

// Check the token can write to the repo. Returns the GitHub login.
export async function verifyAccess() {
  const [user, repo] = await Promise.all([gh('/user').catch(() => null), gh(repoPath)])
  if (!repo.permissions?.push) {
    throw new GitHubError(403, 'This token can read the repository but cannot write to it.')
  }
  return user?.login || 'admin'
}

// -> { sha, data } or null when the file does not exist (not published)
export async function readResult(id) {
  try {
    const f = await gh(`${repoPath}/contents/${resultPath(id)}?ref=${GITHUB.branch}&t=${Date.now()}`)
    // Files over 1 MB come back without inline content
    const text = f.content ? decodeBase64(f.content) : decodeBase64((await gh(`${repoPath}/git/blobs/${f.sha}`)).content)
    return { sha: f.sha, data: JSON.parse(text) }
  } catch (e) {
    if (e.status === 404) return null
    throw e
  }
}

export async function writeResult(id, data, sha, message) {
  const res = await gh(`${repoPath}/contents/${resultPath(id)}`, {
    method: 'PUT',
    body: {
      message,
      content: encodeBase64(JSON.stringify(data, null, 2) + '\n'),
      branch: GITHUB.branch,
      ...(sha ? { sha } : {}),
    },
  })
  return { sha: res.content.sha, commitUrl: res.commit.html_url }
}

export async function deleteResult(id, sha, message) {
  await gh(`${repoPath}/contents/${resultPath(id)}`, {
    method: 'DELETE',
    body: { message, sha, branch: GITHUB.branch },
  })
}

// Any JSON file in the repo (e.g. public/notices.json). -> { sha, data } or null if missing.
export async function readJson(path) {
  try {
    const f = await gh(`${repoPath}/contents/${path}?ref=${GITHUB.branch}&t=${Date.now()}`)
    const text = f.content ? decodeBase64(f.content) : decodeBase64((await gh(`${repoPath}/git/blobs/${f.sha}`)).content)
    return { sha: f.sha, data: JSON.parse(text) }
  } catch (e) {
    if (e.status === 404) return null
    throw e
  }
}

export async function writeJson(path, data, sha, message) {
  const res = await gh(`${repoPath}/contents/${path}`, {
    method: 'PUT',
    body: {
      message,
      content: encodeBase64(JSON.stringify(data, null, 2) + '\n'),
      branch: GITHUB.branch,
      ...(sha ? { sha } : {}),
    },
  })
  return { sha: res.content.sha, commitUrl: res.commit.html_url }
}

export const NOTICES_PATH = 'public/notices.json'

export const actionsUrl = `https://github.com/${GITHUB.owner}/${GITHUB.repo}/actions`
export const tokenUrl = 'https://github.com/settings/personal-access-tokens/new'

// Several file changes as ONE commit (one website update), via the Git Data API.
// changes: [{ path, base64 }] to add or replace, [{ path, delete: true }] to remove.
// Retries on top of newer commits made meanwhile (another admin save).
export async function commitFiles(changes, message) {
  const blobs = await Promise.all(changes.map(async (c) => (c.delete ? null
    : (await gh(`${repoPath}/git/blobs`, { method: 'POST', body: { content: c.base64, encoding: 'base64' } })).sha)))
  for (let attempt = 0; ; attempt++) {
    const ref = await gh(`${repoPath}/git/ref/heads/${GITHUB.branch}`)
    const head = ref.object.sha
    const commit = await gh(`${repoPath}/git/commits/${head}`)
    const tree = await gh(`${repoPath}/git/trees`, {
      method: 'POST',
      body: {
        base_tree: commit.tree.sha,
        tree: changes.map((c, i) => ({ path: c.path, mode: '100644', type: 'blob', sha: c.delete ? null : blobs[i] })),
      },
    })
    const next = await gh(`${repoPath}/git/commits`, { method: 'POST', body: { message, tree: tree.sha, parents: [head] } })
    try {
      await gh(`${repoPath}/git/refs/heads/${GITHUB.branch}`, { method: 'PATCH', body: { sha: next.sha, force: false } })
      return { commit: next.sha }
    } catch (e) {
      if (e.status !== 422 || attempt >= 2) throw e // 422: main moved on; build again on top of it
    }
  }
}

export const jsonBase64 = (data) => encodeBase64(JSON.stringify(data, null, 2) + '\n')
