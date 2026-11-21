import { useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, List, Plus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import Avatar from '../components/ui/Avatar'
import { PriorityBadge, StatusBadge } from '../components/ui/Badge'
import EmptyState from '../components/ui/EmptyState'
import { ErrorState, LoadingBlock } from '../components/ui/Feedback'
import PageHeader from '../components/ui/PageHeader'
import { useResource } from '../hooks/useApi'
import {
  daysFromToday, dueLabel, formatDate, isOverdue, PRIORITY_META, todayISO,
} from '../lib/format'
import { api } from '../services/api'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function toKey(date) {
  const offset = date.getTimezoneOffset()
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10)
}

export default function Calendar() {
  const navigate = useNavigate()
  const [cursor, setCursor] = useState(() => new Date())
  const [view, setView] = useState('month')
  const [selected, setSelected] = useState(todayISO())

  const { data, loading, error, reload } = useResource(
    () => api.get('/tasks', { per_page: 200, sort: 'deadline' }),
    [],
  )

  const tasks = data?.items || []

  const byDate = useMemo(() => {
    const map = {}
    tasks.forEach((task) => {
      if (!task.deadline) return
      const key = String(task.deadline).slice(0, 10)
      if (!map[key]) map[key] = []
      map[key].push(task)
    })
    return map
  }, [tasks])

  const monthCells = useMemo(() => {
    const year = cursor.getFullYear()
    const month = cursor.getMonth()
    const first = new Date(year, month, 1)
    const offset = (first.getDay() + 6) % 7
    const start = new Date(year, month, 1 - offset)
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start)
      date.setDate(start.getDate() + index)
      return date
    })
  }, [cursor])

  const monthLabel = cursor.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
  const selectedTasks = byDate[selected] || []
  const upcoming = useMemo(
    () => tasks
      .filter((task) => task.deadline && task.status !== 'Completed')
      .sort((a, b) => String(a.deadline).localeCompare(String(b.deadline)))
      .slice(0, 40),
    [tasks],
  )

  const shiftMonth = (delta) => {
    const next = new Date(cursor)
    next.setMonth(cursor.getMonth() + delta, 1)
    setCursor(next)
  }

  const isCurrentMonth = (date) => date.getMonth() === cursor.getMonth()

  if (error) return <ErrorState error={error} onRetry={reload} />

  return (
    <div className="fade-in">
      <PageHeader
        icon={CalendarDays}
        title="Calendar"
        subtitle="See every deadline, spot overdue work and plan the weeks ahead."
        actions={(
          <>
            <div className="flex items-center rounded-xl border border-line bg-white p-0.5">
              <button
                type="button"
                onClick={() => setView('month')}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold transition-colors ${
                  view === 'month' ? 'bg-brand-50 text-brand-700' : 'text-ink-400 hover:text-ink-700'
                }`}
              >
                <CalendarDays size={13} /> Month
              </button>
              <button
                type="button"
                onClick={() => setView('list')}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold transition-colors ${
                  view === 'list' ? 'bg-brand-50 text-brand-700' : 'text-ink-400 hover:text-ink-700'
                }`}
              >
                <List size={13} /> List
              </button>
            </div>
            <button type="button" className="btn-primary" onClick={() => navigate('/tasks')}>
              <Plus size={14} /> New task
            </button>
          </>
        )}
      />

      {loading && !data ? (
        <LoadingBlock label="Loading deadlines…" rows={6} />
      ) : view === 'month' ? (
        <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <div className="flex items-center gap-2">
                <button type="button" className="icon-btn !h-8 !w-8" onClick={() => shiftMonth(-1)} aria-label="Previous month">
                  <ChevronLeft size={15} />
                </button>
                <button type="button" className="icon-btn !h-8 !w-8" onClick={() => shiftMonth(1)} aria-label="Next month">
                  <ChevronRight size={15} />
                </button>
                <h2 className="ml-1 text-[14px] font-bold text-ink-900">{monthLabel}</h2>
              </div>
              <button
                type="button"
                className="btn-ghost !py-1.5"
                onClick={() => { setCursor(new Date()); setSelected(todayISO()) }}
              >
                Today
              </button>
            </div>

            <div className="grid grid-cols-7 border-b border-line bg-mist">
              {WEEKDAYS.map((day) => (
                <div key={day} className="px-2 py-2 text-center text-[10px] font-bold uppercase tracking-[0.08em] text-ink-400">
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7">
              {monthCells.map((date) => {
                const key = toKey(date)
                const dayTasks = byDate[key] || []
                const isToday = key === todayISO()
                const isSelected = key === selected
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelected(key)}
                    className={`min-h-[92px] border-b border-r border-line/70 p-1.5 text-left align-top transition-colors last:border-r-0 ${
                      isCurrentMonth(date) ? 'bg-white hover:bg-lav-50' : 'bg-mist/60'
                    } ${isSelected ? 'ring-2 ring-inset ring-brand-300' : ''}`}
                  >
                    <span
                      className={`inline-grid h-6 min-w-6 place-items-center rounded-lg px-1 text-[11px] font-bold ${
                        isToday ? 'bg-brand-600 text-white' : isCurrentMonth(date) ? 'text-ink-600' : 'text-ink-300'
                      }`}
                    >
                      {date.getDate()}
                    </span>
                    <span className="mt-1 block space-y-1">
                      {dayTasks.slice(0, 2).map((task) => (
                        <span
                          key={task.task_id}
                          className={`flex items-center gap-1 truncate rounded-md px-1 py-0.5 text-[9.5px] font-medium ${
                            task.status === 'Completed'
                              ? 'bg-emerald-50 text-emerald-700'
                              : isOverdue(task)
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-lav-100 text-brand-800'
                          }`}
                        >
                          <span className={`h-1 w-1 shrink-0 rounded-full ${PRIORITY_META[task.priority]?.dot}`} />
                          <span className="truncate">{task.title}</span>
                        </span>
                      ))}
                      {dayTasks.length > 2 && (
                        <span className="block px-1 text-[9px] font-semibold text-ink-400">
                          +{dayTasks.length - 2} more
                        </span>
                      )}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-2.5 text-[10.5px] text-ink-400">
              <span className="font-semibold uppercase tracking-[0.08em]">Priority</span>
              {['High', 'Medium', 'Low'].map((priority) => (
                <span key={priority} className="flex items-center gap-1">
                  <span className={`h-1.5 w-1.5 rounded-full ${PRIORITY_META[priority].dot}`} /> {priority}
                </span>
              ))}
              <span className="ml-auto flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-500" /> Overdue
              </span>
            </div>
          </section>

          <section className="card h-fit p-4">
            <h2 className="text-[13px] font-bold text-ink-900">{formatDate(selected)}</h2>
            <p className="mt-0.5 text-[11px] text-ink-400">
              {selectedTasks.length} {selectedTasks.length === 1 ? 'task' : 'tasks'} due
            </p>
            <div className="mt-3 space-y-2">
              {selectedTasks.length === 0 && (
                <p className="rounded-xl border border-dashed border-line bg-mist px-3 py-6 text-center text-[12px] text-ink-400">
                  Nothing due on this day.
                </p>
              )}
              {selectedTasks.map((task) => (
                <button
                  key={task.task_id}
                  type="button"
                  onClick={() => navigate(`/tasks?task=${task.task_id}`)}
                  className="w-full rounded-xl border border-line px-3 py-2.5 text-left transition-colors hover:border-brand-200 hover:bg-lav-50"
                >
                  <p className="truncate text-[12px] font-semibold text-ink-800">{task.title}</p>
                  <p className="mt-0.5 truncate text-[10.5px] text-ink-400">{task.project_name}</p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <StatusBadge status={task.status} dot={false} />
                    <PriorityBadge priority={task.priority} />
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <section className="card overflow-hidden">
          {upcoming.length === 0 ? (
            <div className="p-5">
              <EmptyState icon={CalendarDays} title="No upcoming deadlines" description="Tasks with deadlines will be listed here." />
            </div>
          ) : (
            <ul className="divide-y divide-line/70">
              {upcoming.map((task) => {
                const days = daysFromToday(task.deadline)
                return (
                  <li key={task.task_id}>
                    <button
                      type="button"
                      onClick={() => navigate(`/tasks?task=${task.task_id}`)}
                      className="flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-lav-50"
                    >
                      <span
                        className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-[10px] font-bold leading-tight ${
                          isOverdue(task) ? 'bg-rose-50 text-rose-600' : 'bg-lav-100 text-brand-700'
                        }`}
                      >
                        {formatDate(task.deadline).split(' ').slice(0, 2).join(' ')}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold text-ink-800">{task.title}</span>
                        <span className="block truncate text-[10.5px] text-ink-400">
                          {task.project_name} · {task.assignee_name || 'Unassigned'} · {dueLabel(task)}
                        </span>
                      </span>
                      {days !== null && days >= 0 && (
                        <span className="hidden shrink-0 text-[10.5px] text-ink-400 sm:block">
                          in {days} {days === 1 ? 'day' : 'days'}
                        </span>
                      )}
                      <PriorityBadge priority={task.priority} />
                      <StatusBadge status={task.status} />
                      {task.assignee_name && <Avatar name={task.assignee_name} size="xs" />}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}
