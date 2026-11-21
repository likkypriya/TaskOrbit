import { Activity as ActivityIcon } from 'lucide-react'

import { relativeTime } from '../../lib/format'
import Avatar from '../ui/Avatar'
import EmptyState from '../ui/EmptyState'

const TONE_DOTS = {
  task: 'bg-brand-500',
  project: 'bg-violet-500',
  user: 'bg-emerald-500',
  team: 'bg-amber-500',
  comment: 'bg-sky-500',
  attachment: 'bg-rose-500',
  auth: 'bg-ink-300',
}

export default function ActivityFeed({ items = [], showAvatar = true }) {
  if (!items.length) {
    return <EmptyState icon={ActivityIcon} title="No activity yet" description="Actions across the workspace will appear here." />
  }

  return (
    <ol className="relative space-y-3.5 before:absolute before:left-[15px] before:top-2 before:h-[calc(100%-16px)] before:w-px before:bg-line">
      {items.map((item) => (
        <li key={item.activity_id} className="relative flex gap-3">
          {showAvatar ? (
            <Avatar name={item.user_name || 'System'} size="xs" className="ring-2 ring-white" />
          ) : (
            <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${TONE_DOTS[item.entity_type] || 'bg-brand-400'}`} />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] leading-snug text-ink-700">
              {item.user_name && (
                <span className="font-semibold text-ink-900">{item.user_name} </span>
              )}
              {item.action}
            </p>
            <p className="mt-0.5 text-[10.5px] text-ink-400">{relativeTime(item.created_at)}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}
