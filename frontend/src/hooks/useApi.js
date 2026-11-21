import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Fetch a resource and expose { data, loading, error, reload }.
 * `deps` are compared by value; the fetcher may be re-created on each render.
 */
export function useResource(fetcher, deps = [], { auto = true } = {}) {
  const [state, setState] = useState({ data: null, loading: auto, error: null })
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher
  const key = JSON.stringify(deps)

  const load = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }))
    try {
      const response = await fetcherRef.current()
      const data = response && typeof response === 'object' && 'data' in response
        ? response.data
        : response
      setState({ data, loading: false, error: null })
      return data
    } catch (error) {
      setState({ data: null, loading: false, error })
      return null
    }
  }, [key])

  useEffect(() => {
    if (auto) load()
  }, [load, auto])

  return { ...state, reload: load, setData: (data) => setState({ data, loading: false, error: null }) }
}

export function useDebounced(value, delay = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(timer)
  }, [value, delay])
  return debounced
}
