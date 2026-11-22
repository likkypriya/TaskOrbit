import { api } from './api'

// Warms the data and the code for every workspace page right after sign-in, so
// clicking a menu item renders from cache instead of waiting on the network.
// Requests are sent in the background, so they never delay the page on screen.

const PAGE_MODULES = [
  () => import('../pages/Dashboard'),
  () => import('../pages/Projects'),
  () => import('../pages/Tasks'),
  () => import('../pages/Team'),
  () => import('../pages/Calendar'),
  () => import('../pages/Reports'),
  () => import('../pages/Notifications'),
  () => import('../pages/Settings'),
  () => import('../pages/ProjectDetail'),
  () => import('../pages/ActivityLog'),
  () => import('../pages/Users'),
]

function isoDaysAgo(days) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  const offset = date.getTimezoneOffset()
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10)
}

function todayISO() {
  const now = new Date()
  const offset = now.getTimezoneOffset()
  return new Date(now.getTime() - offset * 60000).toISOString().slice(0, 10)
}

/** Every GET the workspace pages issue on their default view. */
function workspaceQueries(role) {
  const requests = [
    () => api.get('/dashboard'),
    () => api.get('/projects', { sort: 'newest', page: 1, per_page: 9 }),
    () => api.get('/projects', { per_page: 200 }),
    () => api.get('/tasks', { sort: 'deadline', page: 1, per_page: 12 }),
    () => api.get('/tasks', { per_page: 200, sort: 'deadline' }),
    () => api.get('/teams'),
    () => api.get('/reports/team-productivity'),
    () => api.get('/notifications', { limit: 8 }),
    () => api.get('/notifications', { limit: 100 }),
    () => api.get('/reports/project-completion', { from: isoDaysAgo(90), to: todayISO() }),
    () => api.get('/reports/task-status', { from: isoDaysAgo(90), to: todayISO() }),
    () => api.get('/reports/overdue', { from: isoDaysAgo(90), to: todayISO() }),
    () => api.get('/reports/member-performance', { from: isoDaysAgo(90), to: todayISO() }),
  ]
  if (role === 'admin' || role === 'manager') {
    requests.push(() => api.get('/activity', { page: 1, per_page: 20 }))
    requests.push(
      () => api.get('/reports/system-activity', { from: isoDaysAgo(90), to: todayISO() }),
    )
  }
  if (role === 'admin') {
    requests.push(() => api.get('/users', { sort: 'newest', page: 1, per_page: 10 }))
  }
  return requests
}

let warmedFor = null
let warmTimer = null
let lastRole = null

function runWarm(role) {
  lastRole = role
  // Page code first: chunks are small and make navigation render instantly.
  PAGE_MODULES.forEach((load) => {
    load().catch(() => {})
  })
  workspaceQueries(role).forEach((call) => {
    call().catch(() => {})
  })
}

/**
 * Run the warm-up after a delay, so it never competes with the request for the
 * page the user is actually looking at (the dashboard right after sign-in).
 */
function scheduleWarm(role, delay) {
  window.clearTimeout(warmTimer)
  const start = () => {
    if (warmedFor !== role) return
    runWarm(role)
  }
  warmTimer = window.setTimeout(() => {
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(start, { timeout: 1200 })
    } else {
      start()
    }
  }, delay)
}

/** Warm cached data + page chunks for the signed-in role (cheap to call twice). */
export function warmWorkspace(role) {
  if (!role) return
  lastRole = role
  if (warmedFor === role) return
  warmedFor = role
  if (typeof window === 'undefined') return
  scheduleWarm(role, 900)
}

/** Forget what was warmed so the next sign-in warms again. */
export function resetWarmCache() {
  warmedFor = null
  window.clearTimeout(warmTimer)
}

/** Fetch one project ahead of a click (used when hovering a project card). */
export function prefetchProject(projectId) {
  if (projectId) api.get(`/projects/${projectId}`).catch(() => {})
}

/** Fetch one team's detail modal ahead of a click. */
export function prefetchTeam(teamId) {
  if (teamId) api.get(`/teams/${teamId}`).catch(() => {})
}

/**
 * Warm task drawers for the rows on screen: one bulk request returns the task,
 * its comments, files and history, and each one is cached under the exact key
 * the drawer reads, so opening a task is instant.
 */
export function prefetchTaskDetails(taskIds) {
  const ids = [...new Set((taskIds || []).filter(Boolean))]
  if (!ids.length) return
  // The endpoint accepts 25 ids per call; a page of rows fits in one request.
  for (let index = 0; index < ids.length; index += 25) {
    const chunk = ids.slice(index, index + 25)
    api.get('/tasks/details', { ids: chunk.join(',') })
      .then((response) => {
        ;(response.data || []).forEach((item) => {
          api.prime('/tasks/details', { ids: String(item.task.task_id) }, { success: true, data: [item] })
        })
      })
      .catch(() => {})
  }
}

if (typeof window !== 'undefined') {
  // A write invalidates the cache; re-warm it so the next click is instant too.
  window.addEventListener('taskorbit:mutated', () => {
    if (!lastRole || !warmedFor) return
    scheduleWarm(lastRole, 1500)
  })
}
