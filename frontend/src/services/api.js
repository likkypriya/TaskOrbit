// Same origin in production (Flask serves the built app); the Vite dev server
// proxies /api to the local Flask backend.
const API_BASE = import.meta.env.VITE_API_URL || '/api'
const TOKEN_KEY = 'taskorbit.token'

// Navigating between pages re-reads the same lists and summaries. Serving those
// GETs from a very short-lived cache (and de-duplicating parallel ones) makes
// page changes instant; any write clears it so nothing stale is ever shown.
const GET_CACHE_TTL_MS = 15000
const getCache = new Map()
const pendingGets = new Map()

let authToken = localStorage.getItem(TOKEN_KEY) || null

function clearGetCache() {
  getCache.clear()
  pendingGets.clear()
}

export function setToken(token) {
  authToken = token
  clearGetCache()
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

export function getToken() {
  return authToken
}

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details || {}
  }
}

function buildQuery(params) {
  if (!params) return ''
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return
    search.append(key, value)
  })
  const query = search.toString()
  return query ? `?${query}` : ''
}

async function performRequest(path, { method = 'GET', body, query, isForm = false } = {}) {
  const headers = {}
  if (authToken) headers.Authorization = `Bearer ${authToken}`
  if (body && !isForm) headers['Content-Type'] = 'application/json'

  let response
  try {
    response = await fetch(`${API_BASE}${path}${buildQuery(query)}`, {
      method,
      headers,
      body: isForm ? body : body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(
      'Cannot reach the API server. Is the backend running?',
      0,
    )
  }

  if (response.status === 401 && !path.startsWith('/auth/login')) {
    setToken(null)
    window.dispatchEvent(new Event('taskorbit:unauthorized'))
  }

  const contentType = response.headers.get('Content-Type') || ''
  const payload = contentType.includes('application/json')
    ? await response.json().catch(() => ({}))
    : await response.text()

  if (!response.ok) {
    const message =
      (typeof payload === 'object' && payload.message) || 'The request could not be completed.'
    throw new ApiError(message, response.status, payload?.errors)
  }

  return typeof payload === 'object' ? payload : { success: true, data: payload }
}

async function request(path, options = {}) {
  const { method = 'GET', query } = options
  if (method !== 'GET') {
    // A write invalidates every cached read so the next render is fresh.
    clearGetCache()
    return performRequest(path, options)
  }

  const key = `${path}${buildQuery(query)}`
  const cached = getCache.get(key)
  if (cached && Date.now() - cached.savedAt < GET_CACHE_TTL_MS) return cached.payload

  const pending = pendingGets.get(key)
  if (pending) return pending

  const promise = performRequest(path, options)
  pendingGets.set(key, promise)
  try {
    const payload = await promise
    getCache.set(key, { payload, savedAt: Date.now() })
    return payload
  } finally {
    pendingGets.delete(key)
  }
}

export const api = {
  get: (path, query) => request(path, { query }),
  post: (path, body) => request(path, { method: 'POST', body }),
  put: (path, body) => request(path, { method: 'PUT', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  delete: (path) => request(path, { method: 'DELETE' }),
  upload: (path, formData) => request(path, { method: 'POST', body: formData, isForm: true }),

  download: async (path, fallbackName = 'download') => {
    const response = await fetch(`${API_BASE}${path}`, {
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
    })
    if (!response.ok) throw new ApiError('The file could not be downloaded.', response.status)
    const blob = await response.blob()
    const disposition = response.headers.get('Content-Disposition') || ''
    const match = disposition.match(/filename="?([^";]+)"?/)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = match ? match[1] : fallbackName
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  },

  exportCsv: async (path, query, filename) => {
    const response = await fetch(
      `${API_BASE}${path}${buildQuery({ ...query, format: 'csv' })}`,
      { headers: authToken ? { Authorization: `Bearer ${authToken}` } : {} },
    )
    if (!response.ok) throw new ApiError('The export could not be generated.', response.status)
    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  },
}
