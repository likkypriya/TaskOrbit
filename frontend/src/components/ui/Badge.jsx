import {
  PRIORITY_META, PROJECT_STATUS_META, ROLE_META, STATUS_META,
} from '../../lib/format'

export function StatusBadge({ status, dot = true }) {
  const meta = STATUS_META[status] || STATUS_META['To Do']
  return (
    <span className={`chip ${meta.chip}`}>
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />}
      {status}
    </span>
  )
}

export function PriorityBadge({ priority }) {
  const meta = PRIORITY_META[priority] || PRIORITY_META.Medium
  return (
    <span className={`chip ${meta.chip}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {priority}
    </span>
  )
}

export function ProjectStatusBadge({ status }) {
  const meta = PROJECT_STATUS_META[status] || PROJECT_STATUS_META.planning
  return (
    <span className={`chip ${meta.chip}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  )
}

export function RoleBadge({ role }) {
  const meta = ROLE_META[role] || ROLE_META.team_member
  return <span className={`chip ${meta.chip}`}>{meta.label}</span>
}

export function Dot({ tone = 'bg-ink-300', className = '' }) {
  return <span className={`inline-block h-2 w-2 rounded-full ${tone} ${className}`} />
}
