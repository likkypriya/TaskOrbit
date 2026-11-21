import {
  CalendarDays, CheckCircle2, Clock3, ListChecks, MessageSquare, Timer, TrendingUp,
} from 'lucide-react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { Link, useNavigate } from 'react-router-dom'

import ChartCard, { ChartTooltip } from '../components/charts/ChartCard'
import DashboardHeader from '../components/dashboard/DashboardHeader'
import DeadlineList from '../components/dashboard/DeadlineList'
import Avatar from '../components/ui/Avatar'
import { PriorityBadge, StatusBadge } from '../components/ui/Badge'
import EmptyState from '../components/ui/EmptyState'
import { ErrorState, LoadingBlock } from '../components/ui/Feedback'
import ProgressBar from '../components/ui/ProgressBar'
import StatCard from '../components/ui/StatCard'
import { useAuth } from '../context/AuthContext'
import { useResource } from '../hooks/useApi'
import {
  dueLabel, formatNumber, isOverdue, percent, relativeTime, STATUS_META,
} from '../lib/format'
import { api } from '../services/api'

const STATUS_FILLS = {
  'To Do': '#c3cbd9',
  'In Progress': '#6366f1',
  'Under Review': '#f59e0b',
  Completed: '#10b981',
}

export default function MemberDashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data, loading, error, reload } = useResource(() => api.get('/dashboard'), [])

  if (loading && !data) return <LoadingBlock label="Loading your tasks…" rows={5} />
  if (error) return <ErrorState error={error} onRetry={reload} />
  if (!data) return null

  const stats = data.stats || {}
  const statusData = (data.status_distribution || []).filter((item) => item.count > 0)
  const tasks = data.assigned_tasks || []

  return (
    <div className="fade-in">
      <DashboardHeader
        subtitle={`You have ${formatNumber(stats.pending_tasks)} open tasks and ${formatNumber(stats.overdue_tasks)} overdue items to catch up on.`}
        actions={(
          <>
            <Link to="/calendar" className="btn-ghost">
              <CalendarDays size={15} /> Calendar
            </Link>
            <Link to="/tasks" className="btn-primary">
              <ListChecks size={15} /> My tasks
            </Link>
          </>
        )}
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
        <StatCard label="My total tasks" value={formatNumber(stats.total_tasks)} icon={ListChecks} tone="ink" hint="Assigned to you" />
        <StatCard label="Pending" value={formatNumber(stats.pending_tasks)} icon={Clock3} tone="amber" hint="Due or upcoming" />
        <StatCard label="In progress" value={formatNumber(stats.in_progress_tasks)} icon={Timer} tone="brand" hint="Actively being worked" />
        <StatCard label="Completed" value={formatNumber(stats.completed_tasks)} icon={CheckCircle2} tone="emerald" hint="Delivered" />
        <StatCard label="Overdue" value={formatNumber(stats.overdue_tasks)} icon={Clock3} tone="rose" hint="Needs attention" />
        <StatCard
          label="Completion"
          value={percent(stats.completion_percentage)}
          icon={TrendingUp}
          tone="brand"
          progress={Number(stats.completion_percentage || 0)}
          hint="Your overall progress"
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <ChartCard
          title="My status mix"
          subtitle="Distribution of your assigned work"
          height={230}
          empty={statusData.length === 0}
          emptyLabel="No tasks assigned yet."
        >
          <div className="flex h-full items-center gap-4">
            <div className="h-full w-[55%]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="count"
                    nameKey="status"
                    innerRadius="58%"
                    outerRadius="88%"
                    paddingAngle={3}
                    stroke="none"
                  >
                    {statusData.map((entry) => (
                      <Cell key={entry.status} fill={STATUS_FILLS[entry.status] || '#6366f1'} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip suffix=" tasks" />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="flex-1 space-y-2">
              {data.status_distribution.map((item) => (
                <li key={item.status} className="flex items-center justify-between text-[11.5px]">
                  <span className="flex items-center gap-1.5 text-ink-500">
                    <span className={`h-2 w-2 rounded-full ${STATUS_META[item.status]?.dot}`} />
                    {item.status}
                  </span>
                  <span className="font-bold text-ink-800">{item.count}</span>
                </li>
              ))}
            </ul>
          </div>
        </ChartCard>

        <section className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="section-title">Upcoming deadlines</h2>
              <p className="mt-0.5 text-[11.5px] text-ink-400">Keep the next two weeks in view</p>
            </div>
            <Link to="/tasks" className="text-[11.5px] font-semibold text-brand-600 hover:text-brand-700">
              All tasks
            </Link>
          </div>
          <DeadlineList tasks={data.upcoming_deadlines || []} onSelect={() => navigate('/tasks')} />
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.45fr_1fr]">
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <h2 className="section-title">Assigned to me</h2>
              <p className="mt-0.5 text-[11.5px] text-ink-400">Your active task list, soonest first</p>
            </div>
            <Link to="/tasks" className="text-[11.5px] font-semibold text-brand-600 hover:text-brand-700">
              Open list
            </Link>
          </div>
          {tasks.length === 0 ? (
            <div className="p-5">
              <EmptyState icon={ListChecks} title="Nothing assigned" description="Tasks your manager assigns will show up here." />
            </div>
          ) : (
            <ul className="divide-y divide-line/70">
              {tasks.map((task) => (
                <li key={task.task_id}>
                  <button
                    type="button"
                    onClick={() => navigate(`/tasks?task=${task.task_id}`)}
                    className="flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-lav-50"
                  >
                    <span className={`h-8 w-1 shrink-0 rounded-full ${
                      task.status === 'Completed' ? 'bg-emerald-400'
                        : isOverdue(task) ? 'bg-rose-400' : 'bg-brand-400'
                    }`} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-semibold text-ink-800">
                        {task.title}
                      </span>
                      <span className="block truncate text-[10.5px] text-ink-400">
                        {task.project_name} · {dueLabel(task)}
                      </span>
                    </span>
                    <span className="hidden sm:block">
                      <PriorityBadge priority={task.priority} />
                    </span>
                    <StatusBadge status={task.status} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5">
          <div className="mb-4">
            <h2 className="section-title">Recent comments</h2>
            <p className="mt-0.5 text-[11.5px] text-ink-400">Conversations on your tasks</p>
          </div>
          {(data.recent_comments || []).length === 0 ? (
            <EmptyState icon={MessageSquare} title="No comments yet" description="Comments from your team will appear here." />
          ) : (
            <ul className="space-y-3">
              {data.recent_comments.map((comment) => (
                <li key={comment.comment_id} className="rounded-xl border border-line/70 bg-white p-3">
                  <div className="flex items-center gap-2">
                    <Avatar name={comment.user_name} size="xs" />
                    <span className="text-[11.5px] font-semibold text-ink-800">{comment.user_name}</span>
                    <span className="ml-auto text-[10px] text-ink-400">{relativeTime(comment.created_at)}</span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-[12px] leading-relaxed text-ink-600">
                    {comment.comment_text}
                  </p>
                  <p className="mt-1.5 truncate text-[10.5px] font-medium text-brand-600">{comment.task_title}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card mt-4 flex flex-col items-start justify-between gap-3 p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <Avatar name={user?.name} size="lg" />
          <div>
            <p className="text-[13.5px] font-bold text-ink-900">{user?.name}</p>
            <p className="text-[11.5px] text-ink-400">
              {user?.job_title || 'Team member'} · {formatNumber(stats.completed_tasks)} tasks delivered
            </p>
            <div className="mt-2 w-52">
              <ProgressBar value={stats.completion_percentage} height="h-1.5" tone="emerald" />
            </div>
          </div>
        </div>
        <Link to="/settings" className="btn-ghost">Update profile</Link>
      </section>
    </div>
  )
}
