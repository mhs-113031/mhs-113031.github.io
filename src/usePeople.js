import { useEffect, useState } from 'react'

// Teachers & staff list, edited in the admin panel (public/people/people.json).
// Public data only: names, designations, subjects and photo paths.
export const PEOPLE_PATH = 'public/people/people.json'
export const PLACEHOLDER_PHOTO = 'people/placeholder.svg'

export function usePeople() {
  const [state, setState] = useState({ status: 'loading', data: null })
  useEffect(() => {
    let cancelled = false
    fetch(`./people/people.json?t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((data) => !cancelled && setState({ status: 'ready', data }))
      .catch(() => !cancelled && setState({ status: 'error', data: null }))
    return () => { cancelled = true }
  }, [])
  return state
}
