import { useLocation, useSearchParams } from 'react-router-dom'
import { useCallback, useEffect, useMemo, useRef } from 'react'

const PREFIX = 'acex.list-filters.'

// Storage can be blocked: then a page opens as it did before.
function recall(path) {
  try {
    return sessionStorage.getItem(PREFIX + path)
  } catch {
    return null
  }
}

// `fold` names the params a page used to filter on, one for each field, before it had one search box. An address
// that still carries one (a bookmark, a shared link) has its text moved into `q`, which looks in all those fields,
// so the link keeps finding what it did instead of showing everything with no filter in sight.
//
// A page opened with nothing after its path (the menu, a "back" link) gets the params it had last in this browser tab.
// `forget` names those that are not kept: they open something on the page rather than filter it.
export function useQueryParams(defaults, { fold = [], forget = [] } = {}) {
  const defaultsRef = useRef(defaults)
  const foldRef = useRef(fold)
  const forgetRef = useRef(forget)
  const { pathname, search } = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()

  const remember = useCallback((from) => {
    const kept = new URLSearchParams()
    for (const [key, value] of from) {
      if (key in defaultsRef.current && !forgetRef.current.includes(key)) kept.append(key, value)
    }
    try {
      sessionStorage.setItem(PREFIX + pathname, kept.toString())
    } catch {
      // not kept
    }
  }, [pathname])

  // Read while rendering, so that the first request the page makes is already the filtered one.
  const restored = search === '' ? recall(pathname) : null
  const current = useMemo(
    () => (restored ? new URLSearchParams(restored) : searchParams),
    [restored, searchParams],
  )

  useEffect(() => {
    if (restored) setSearchParams(restored, { replace: true })
    else remember(searchParams)
  }, [restored, searchParams, setSearchParams, remember])

  useEffect(() => {
    const old = foldRef.current.filter(key => searchParams.get(key))
    if (old.length === 0) return
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      const text = next.get('q') || next.get(old[0])
      old.forEach(key => next.delete(key))
      next.set('q', text)
      return next
    }, { replace: true })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps -- once, for the address the page was opened with

  // A default that is a list reads every value of the key (`?site=hq&site=lund`), so one value in an address that
  // was made before the key took several is a list of one.
  const params = useMemo(() => {
    const result = { ...defaultsRef.current }
    for (const key of Object.keys(defaultsRef.current)) {
      if (Array.isArray(defaultsRef.current[key])) {
        const all = current.getAll(key).filter(value => value !== '')
        if (all.length > 0) result[key] = all
        continue
      }
      const raw = current.get(key)
      if (raw !== null) {
        result[key] = typeof defaultsRef.current[key] === 'number' ? Number(raw) : raw
      }
    }
    return result
  }, [current])

  const setParams = useCallback((updates) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      for (const [k, v] of Object.entries(updates)) {
        if (Array.isArray(v)) {
          next.delete(k)
          v.filter(value => value !== '' && value !== null && value !== undefined)
            .forEach(value => next.append(k, String(value)))
        } else if (v === undefined || v === null || v === '') {
          next.delete(k)
        } else {
          next.set(k, String(v))
        }
      }
      // Before the address changes: one that is cleared must not be filled again from what was there.
      remember(next)
      return next
    }, { replace: true })
  }, [setSearchParams, remember])

  return [params, setParams]
}
