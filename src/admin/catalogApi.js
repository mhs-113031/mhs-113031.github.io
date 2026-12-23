import { useCallback, useEffect, useState } from 'react'
import { readJson, writeJson } from './github.js'
import { CATALOG_PATH, applyCatalog, currentCatalog, sortEntries } from '../results.js'

// Admin helpers for the result list (public/results/catalog.json).

const DHAKA = 'Asia/Dhaka'
export const prettyTime = (iso) => new Date(iso).toLocaleString('en-GB', { timeZone: DHAKA, dateStyle: 'medium', timeStyle: 'short' })

// The catalog file: load, and save (which also rebuilds RESULTS for this admin tab).
export function useCatalog(onChange) {
  const [state, setState] = useState({ status: 'loading' })
  const load = useCallback(async () => {
    setState({ status: 'loading' })
    try {
      const f = await readJson(CATALOG_PATH)
      setState({ status: 'ready', sha: f?.sha || null, exists: !!f, data: f?.data?.results ? f.data : currentCatalog() })
    } catch (e) { setState({ status: 'error', error: e.message }) }
  }, [])
  useEffect(() => {
    let cancelled = false
    readJson(CATALOG_PATH)
      .then((f) => !cancelled && setState({ status: 'ready', sha: f?.sha || null, exists: !!f, data: f?.data?.results ? f.data : currentCatalog() }))
      .catch((e) => !cancelled && setState({ status: 'error', error: e.message }))
    return () => { cancelled = true }
  }, [])
  const save = async (data, message) => {
    const clean = { examTypes: data.examTypes, results: sortEntries(data.results, data.examTypes) }
    const res = await writeJson(CATALOG_PATH, clean, state.sha, message)
    setState({ status: 'ready', sha: res.sha, exists: true, data: clean })
    applyCatalog(clean, { all: true })
    onChange?.()
    return clean
  }
  return { ...state, load, save }
}

