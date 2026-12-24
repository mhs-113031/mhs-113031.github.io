// Admin panel: Firebase helpers for the Students and Blog pages.
import { sessionStore, db } from '../community/firebase.js'

// The admin's Firebase sign-in, for this browser tab only.
export const fbAdmin = sessionStore('sessionStorage', 'mhs-admin-fb')

const SECTION = { science: 'Science', humanities: 'Humanities', commerce: 'Business Studies' }
export const classLabel = (p) => (p.role === 'ex' ? 'Ex-student' : `Class ${p.class}${p.section ? ` · ${SECTION[p.section] || p.section}` : ''}`)

export async function loadStudents() {
  const data = await db('students', { auth: fbAdmin })
  return Object.entries(data || {}).map(([uid, p]) => ({ ...p, uid })).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
}
