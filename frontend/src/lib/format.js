export const STATUSES = ['To Do', 'In Progress', 'Under Review', 'Completed']
export const PRIORITIES = ['High', 'Medium', 'Low']
export const PROJECT_STATUSES = ['planning', 'active', 'on_hold', 'completed']
export const ROLES = ['admin', 'manager', 'project_lead', 'team_member']

export const STATUS_META = {
  'To Do': {
    chip: 'bg-ink-200/40 text-ink-600 ring-1 ring-ink-200',
    dot: 'bg-ink-300',
    bar: 'from-slate-300 to-slate-400',
  },
  'In Progress': {
    chip: 'bg-brand-50 text-brand-700 ring-1 ring-brand-200',
    dot: 'bg-brand-500',
    bar: 'from-brand-400 to-brand-600',
  },
  'Under Review': {
    chip: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
    dot: 'bg-amber-500',
    bar: 'from-amber-400 to-amber-500',
  },
  Completed: {
    chip: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
    dot: 'bg-emerald-500',
    bar: 'from-emerald-400 to-emerald-600',
  },
}

export const PRIORITY_META = {
  High: { chip: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200', dot: 'bg-rose-500' },
  Medium: { chip: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200', dot: 'bg-amber-500' },
  Low: { chip: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200', dot: 'bg-sky-500' },
}

export const PROJECT_STATUS_META = {
  planning: { label: 'Planning', chip: 'bg-lav-200/70 text-brand-800 ring-1 ring-brand-200', dot: 'bg-brand-400' },
  active: { label: 'Active', chip: 'bg-brand-50 text-brand-700 ring-1 ring-brand-200', dot: 'bg-brand-600' },
  on_hold: { label: 'On hold', chip: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200', dot: 'bg-amber-500' },
  completed: { label: 'Completed', chip: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200', dot: 'bg-emerald-500' },
}

export const ROLE_META = {
  admin: { label: 'Admin', short: 'Admin', chip: 'bg-ink-900 text-white' },
  manager: { label: 'Manager', short: 'Manager', chip: 'bg-violet-100 text-violet-800' },
  project_lead: { label: 'Team Lead', short: 'Lead', chip: 'bg-brand-100 text-brand-800' },
  team_member: { label: 'Team Member', short: 'Member', chip: 'bg-lav-200 text-brand-800' },
}

export const CHART_COLORS = ['#6366f1', '#8b5cf6', '#f59e0b', '#10b981']

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})

const shortFormatter = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short' })
const weekdayFormatter = new Intl.DateTimeFormat('en-GB', { weekday: 'short' })

export function parseDate(value) {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatDate(value) {
  const date = parseDate(value)
  return date ? dateFormatter.format(date) : '—'
}

export function formatShortDate(value) {
  const date = parseDate(value)
  return date ? shortFormatter.format(date) : '—'
}

export function formatDateTime(value) {
  const date = parseDate(value)
  if (!date) return '—'
  return `${dateFormatter.format(date)} · ${date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  })}`
}

export function formatWeekday(value) {
  const date = parseDate(value)
  return date ? weekdayFormatter.format(date) : ''
}

export function relativeTime(value) {
  const date = parseDate(value)
  if (!date) return '—'
  const diff = Date.now() - date.getTime()
  const minutes = Math.round(diff / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 7) return `${days}d ago`
  if (days < 30) return `${Math.round(days / 7)}w ago`
  return formatDate(value)
}

export function todayISO() {
  const now = new Date()
  const offset = now.getTimezoneOffset()
  return new Date(now.getTime() - offset * 60000).toISOString().slice(0, 10)
}

export function daysFromToday(value) {
  const date = parseDate(value)
  if (!date) return null
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const target = new Date(date)
  target.setHours(0, 0, 0, 0)
  return Math.round((target - start) / 86400000)
}

export function dueLabel(task) {
  if (!task?.deadline) return 'No deadline'
  if (task.status === 'Completed') return `Due ${formatShortDate(task.deadline)}`
  const days = daysFromToday(task.deadline)
  if (days === null) return 'No deadline'
  if (days < 0) return `Overdue by ${Math.abs(days)}d`
  if (days === 0) return 'Due today'
  if (days === 1) return 'Due tomorrow'
  if (days <= 7) return `Due in ${days}d`
  return `Due ${formatShortDate(task.deadline)}`
}

export function isOverdue(task) {
  if (!task || task.status === 'Completed' || !task.deadline) return false
  const days = daysFromToday(task.deadline)
  return days !== null && days < 0
}

export function initials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

const AVATAR_GRADIENTS = [
  'from-brand-500 to-violet-500',
  'from-indigo-500 to-sky-500',
  'from-fuchsia-500 to-brand-600',
  'from-emerald-500 to-teal-600',
  'from-amber-500 to-orange-600',
  'from-rose-500 to-pink-600',
]

export function avatarGradient(name = '') {
  const hash = [...name].reduce((acc, char) => acc + char.charCodeAt(0), 0)
  return AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length]
}

export function formatNumber(value) {
  const number = Number(value ?? 0)
  if (Number.isNaN(number)) return '0'
  return new Intl.NumberFormat('en-US').format(number)
}

export function percent(value) {
  const number = Math.round(Number(value ?? 0))
  return `${Math.min(100, Math.max(0, number))}%`
}

export function pluralize(count, singular, plural) {
  return `${count} ${count === 1 ? singular : plural || `${singular}s`}`
}
