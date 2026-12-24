// The logged-in student (this browser), as a React hook.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { sessionStore, db } from './firebase.js'

export const student = sessionStore('localStorage', 'mhs-student')

export function useSession(store = student) {
  // The snapshot must be stable between renders: use the stored text, parsed once per change.
  const text = useSyncExternalStore(store.subscribe, () => JSON.stringify(store.get()), () => 'null')
  return useMemo(() => JSON.parse(text), [text])
}

// -> { status: 'loading' | 'ready' | 'error', profile, error, reload }
export function useProfile(session, store = student) {
  const uid = session?.uid
  const [state, setState] = useState({ status: 'loading' })
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!uid) return
    let cancelled = false
    db(`students/${uid}`, { auth: store })
      .then((profile) => !cancelled && setState({ status: 'ready', profile }))
      .catch((e) => !cancelled && setState({ status: 'error', error: e.message }))
    return () => { cancelled = true }
  }, [uid, n, store])
  return { ...state, reload: () => { setState({ status: 'loading' }); setN((x) => x + 1) } }
}
