import { CalendarClock } from 'lucide-react'

import { daysFromToday, dueLabel, formatShortDate, PRIORITY_META } from '../../lib/format'
import { PriorityBadge } from '../ui/Badge'
import EmptyState from '../ui/EmptyState'

export default function DeadlineList({ tasks = [], onSelect, emptyLabel = 'No deadlines in the next two weeks.' }) {
  if (!tasks.length) {
    return <EmptyState icon={CalendarClock} title="Clear horizon" description={emptyLabel} />
  }

  return (
    <ul className="space-y-2">
      {tasks.map((task) => {
        const days = daysFromToday(task.deadline)
        const urgent = days !== null && days <= 2
        return (
          <li key={task.task_id}>
            <button
              type="button"
              onClick={() => onSelect?.(task)}
              className="flex w-full items-center gap-3 rounded-xl border border-line/70 bg-white px-3 py-2.5 text-left transition-all hover:border-brand-200 hover:bg-lav-50"
            >
              <span
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg text-[11px] font-bold ${
                  urgent ? 'bg-rose-50 text-rose-600' : 'bg-lav-100 text-brand-700'
                }`}
              >
                {formatShortDate(task.deadline).split(' ')[0]}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-semibold text-ink-800">
                  {task.title}
                </span>
                <span className="block truncate text-[10.5px] text-ink-400">
                  {task.project_name} · {dueLabel(task)}
                </span>
              </span>
              <PriorityBadge priority={task.priority} />
            </button>
          </li>
        )
      })}
    </ul>
  )
}
