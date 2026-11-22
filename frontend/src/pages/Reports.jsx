import { useState } from 'react'
import { BarChart3, Download, Printer, TrendingUp } from 'lucide-react'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'

import ChartCard, { ChartTooltip } from '../components/charts/ChartCard'
import { PriorityBadge, ProjectStatusBadge, StatusBadge } from '../components/ui/Badge'
import EmptyState from '../components/ui/EmptyState'
import { ErrorState, InlineLoader } from '../components/ui/Feedback'
import PageHeader from '../components/ui/PageHeader'
import ProgressBar from '../components/ui/ProgressBar'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useResource } from '../hooks/useApi'
import {
  CHART_COLORS, formatDate, formatNumber, formatShortDate, percent, todayISO,
} from '../lib/format'
import { api } from '../services/api'

const STATUS_FILLS = {
  'To Do': '#c3cbd9', 'In Progress': '#6366f1', 'Under Review': '#f59e0b', Completed: '#10b981',
}
const PRIORITY_FILLS = { High: '#f43f5e', Medium: '#f59e0b', Low: '#0ea5e9' }

const TABS = [
  { key: 'projects', label: 'Project completion', endpoint: '/reports/project-completion', file: 'project-completion-report.csv' },
  { key: 'tasks', label: 'Task status', endpoint: '/reports/task-status', file: 'task-status-report.csv' },
  { key: 'overdue', label: 'Overdue & pending', endpoint: '/reports/overdue', file: 'overdue-tasks-report.csv' },
  { key: 'members', label: 'Member performance', endpoint: '/reports/member-performance', file: 'member-performance-report.csv' },
  { key: 'teams', label: 'Team productivity', endpoint: '/reports/team-productivity', file: 'team-productivity-report.csv' },
  { key: 'activity', label: 'System activity', endpoint: '/reports/system-activity', file: 'system-activity-report.csv', adminOnly: true },
]

function isoDaysAgo(days) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  const offset = date.getTimezoneOffset()
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10)
}

export default function Reports() {
  const { user } = useAuth()
  const toast = useToast()
  const [tab, setTab] = useState('projects')
  const [from, setFrom] = useState(isoDaysAgo(90))
  const [to, setTo] = useState(todayISO())
  const [exporting, setExporting] = useState(false)

  const tabs = TABS.filter(
    (item) => !item.adminOnly || ['admin', 'manager'].includes(user?.role),
  )
  const active = tabs.find((item) => item.key === tab) || tabs[0]

  const { data: payload, loading, error, reload } = useResource(
    async () => {
      const response = await api.get(active.endpoint, { from, to })
      // Tag each payload with its tab so a slower request cannot be shown in
      // another tab's layout (each report returns a different shape).
      return { data: { ...response.data, tab: active.key } }
    },
    [active.endpoint, from, to],
  )

  // While a newly selected report is loading, keep the previous payload from
  // reaching a layout that expects different fields.
  const data = payload?.tab === active.key ? payload : null

  const exportCsv = async () => {
    setExporting(true)
    try {
      await api.exportCsv(active.endpoint, { from, to }, active.file)
      toast.success('Report exported as CSV.')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setExporting(false)
    }
  }

  const items = data?.items || []
  const daily = data?.daily || []
  const totals = data?.totals || {}

  return (
    <div className="fade-in">
      <PageHeader
        icon={BarChart3}
        title="Reports & analytics"
        subtitle="Delivery health across projects, tasks, people and teams."
        actions={(
          <>
            <button type="button" className="btn-ghost" onClick={() => window.print()}>
              <Printer size={14} /> Print / PDF
            </button>
            <button type="button" className="btn-primary" onClick={exportCsv} disabled={exporting}>
              <Download size={14} /> Export CSV
            </button>
          </>
        )}
      />

      <div className="no-print card mb-4 space-y-3 p-3">
        <div className="flex gap-1 overflow-x-auto">
          {tabs.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`shrink-0 rounded-lg px-3 py-2 text-[12.5px] font-semibold transition-colors ${
                active.key === item.key
                  ? 'bg-brand-50 text-brand-700'
                  : 'text-ink-400 hover:bg-lav-50 hover:text-ink-700'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-2 border-t border-line pt-3">
          <div>
            <label className="label" htmlFor="from">From</label>
            <input
              id="from"
              type="date"
              className="field !w-auto !py-2 text-[12.5px]"
              value={from}
              max={to}
              onChange={(event) => setFrom(event.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="to">To</label>
            <input
              id="to"
              type="date"
              className="field !w-auto !py-2 text-[12.5px]"
              value={to}
              min={from}
              max={todayISO()}
              onChange={(event) => setTo(event.target.value)}
            />
          </div>
          <button
            type="button"
            className="btn-ghost !py-2"
            onClick={() => { setFrom(isoDaysAgo(90)); setTo(todayISO()) }}
          >
            Last 90 days
          </button>
          {loading && <InlineLoader label="Updating report…" />}
        </div>
      </div>

      {error && <ErrorState error={error} onRetry={reload} />}

      {active.key === 'projects' && data && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {[
              ['Projects', totals.projects, 'text-ink-900'],
              ['Tasks tracked', totals.tasks, 'text-ink-900'],
              ['Completed', totals.completed, 'text-emerald-600'],
              ['Overdue', totals.overdue, 'text-rose-600'],
              ['Avg progress', percent(totals.average_progress), 'text-brand-700'],
            ].map(([label, value, tone]) => (
              <div key={label} className="card px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-ink-400">{label}</p>
                <p className={`mt-1 text-[20px] font-extrabold ${tone}`}>{typeof value === 'number' ? formatNumber(value) : value}</p>
              </div>
            ))}
          </div>

          <ChartCard title="Progress by project" subtitle="Average task completion" height={280} empty={items.length === 0}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={items} layout="vertical" margin={{ left: 8, right: 24, top: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 6" stroke="#ecebf6" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10.5, fill: '#96a3b8' }} axisLine={false} tickLine={false} unit="%" />
                <YAxis
                  type="category"
                  dataKey="project_name"
                  width={150}
                  tick={{ fontSize: 10.5, fill: '#45566f' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(value) => (value.length > 20 ? `${value.slice(0, 19)}…` : value)}
                />
                <Tooltip content={<ChartTooltip suffix="%" />} cursor={{ fill: '#f7f5ff' }} />
                <Bar dataKey="progress" name="Progress" radius={[0, 6, 6, 0]} barSize={16}>
                  {items.map((entry) => (
                    <Cell key={entry.project_id} fill={entry.status === 'completed' ? '#10b981' : '#6366f1'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <section className="card overflow-hidden">
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Project</th><th>Project lead</th><th>Status</th><th>Dates</th>
                    <th>Tasks</th><th>Done</th><th>Overdue</th><th className="w-[18%]">Progress</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((row) => (
                    <tr key={row.project_id}>
                      <td className="font-semibold text-ink-800">{row.project_name}</td>
                      <td className="whitespace-nowrap">{row.manager_name || '—'}</td>
                      <td><ProjectStatusBadge status={row.status} /></td>
                      <td className="whitespace-nowrap text-[11.5px] text-ink-400">
                        {formatShortDate(row.start_date)} → {formatShortDate(row.deadline)}
                      </td>
                      <td>{row.total_tasks}</td>
                      <td className="text-emerald-600">{row.completed_tasks}</td>
                      <td className={Number(row.overdue_tasks) ? 'font-semibold text-rose-600' : ''}>{row.overdue_tasks}</td>
                      <td>
                        <div className="flex items-center gap-2">
                          <ProgressBar value={row.progress} height="h-1.5" />
                          <span className="w-9 shrink-0 text-right text-[11px] font-semibold text-ink-500">{percent(row.progress)}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {items.length === 0 && (
              <div className="p-5"><EmptyState icon={TrendingUp} title="No projects in this date range" description="Widen the range to include more projects." /></div>
            )}
          </section>
        </div>
      )}

      {active.key === 'tasks' && data && (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard title="Tasks by status" subtitle={`${data.total} tasks in range`} height={240} empty={items.length === 0}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data.by_status} dataKey="count" nameKey="status" innerRadius="52%" outerRadius="82%" paddingAngle={3} stroke="none">
                    {data.by_status.map((entry) => <Cell key={entry.status} fill={STATUS_FILLS[entry.status]} />)}
                  </Pie>
                  <Tooltip content={<ChartTooltip suffix=" tasks" />} />
                  <Legend verticalAlign="bottom" height={26} iconType="circle" iconSize={7} formatter={(value) => <span style={{ fontSize: 11, color: '#45566f' }}>{value}</span>} />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Tasks by priority" subtitle="Workload risk" height={240} empty={items.length === 0}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.by_priority} margin={{ left: -18, right: 8, top: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 6" stroke="#ecebf6" vertical={false} />
                  <XAxis dataKey="priority" tick={{ fontSize: 11, fill: '#45566f' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10.5, fill: '#96a3b8' }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip content={<ChartTooltip suffix=" tasks" />} cursor={{ fill: '#f7f5ff' }} />
                  <Bar dataKey="count" name="Tasks" radius={[6, 6, 0, 0]} barSize={44}>
                    {data.by_priority.map((entry) => <Cell key={entry.priority} fill={PRIORITY_FILLS[entry.priority]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          <section className="card overflow-hidden">
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>Task</th><th>Project</th><th>Assignee</th><th>Priority</th><th>Status</th><th>Deadline</th><th>Progress</th></tr>
                </thead>
                <tbody>
                  {items.slice(0, 60).map((row) => (
                    <tr key={row.task_id}>
                      <td className="max-w-[260px] truncate font-semibold text-ink-800">{row.title}</td>
                      <td className="max-w-[160px] truncate">{row.project_name}</td>
                      <td className="whitespace-nowrap">{row.assignee_name || 'Unassigned'}</td>
                      <td><PriorityBadge priority={row.priority} /></td>
                      <td><StatusBadge status={row.status} /></td>
                      <td className="whitespace-nowrap text-[12px]">{formatDate(row.deadline)}</td>
                      <td className="text-[12px] font-semibold">{row.progress}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {items.length > 60 && (
              <p className="border-t border-line px-4 py-2.5 text-[11px] text-ink-400">
                Showing the first 60 of {items.length} tasks. Export the CSV for the full list.
              </p>
            )}
          </section>
        </div>
      )}

      {active.key === 'overdue' && data && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="card px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-ink-400">Overdue tasks</p>
              <p className={`mt-1 text-[22px] font-extrabold ${data.total ? 'text-rose-600' : 'text-emerald-600'}`}>{data.total}</p>
            </div>
            {(data.pending_by_status || []).map((row) => (
              <div key={row.status} className="card px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-ink-400">{row.status}</p>
                <p className="mt-1 text-[22px] font-extrabold text-ink-900">{row.count}</p>
              </div>
            ))}
          </div>

          <section className="card overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <h2 className="section-title">Overdue tasks</h2>
              <p className="mt-0.5 text-[11.5px] text-ink-400">Ordered by how long they have been late</p>
            </div>
            {items.length === 0 ? (
              <div className="p-5">
                <EmptyState icon={TrendingUp} title="Nothing overdue" description="Every open task is inside its deadline." />
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr><th>Task</th><th>Project</th><th>Assignee</th><th>Priority</th><th>Status</th><th>Deadline</th><th>Days late</th></tr>
                  </thead>
                  <tbody>
                    {items.map((row) => (
                      <tr key={row.task_id}>
                        <td className="max-w-[280px] truncate font-semibold text-ink-800">{row.title}</td>
                        <td className="max-w-[150px] truncate">{row.project_name}</td>
                        <td className="whitespace-nowrap">{row.assignee_name || 'Unassigned'}</td>
                        <td><PriorityBadge priority={row.priority} /></td>
                        <td><StatusBadge status={row.status} /></td>
                        <td className="whitespace-nowrap text-[12px]">{formatDate(row.deadline)}</td>
                        <td><span className="chip bg-rose-50 text-rose-700 ring-1 ring-rose-200">{row.days_overdue}d</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {active.key === 'members' && data && (
        <div className="space-y-4">
          <ChartCard title="Completion rate by member" subtitle="Completed tasks as a share of assigned work" height={280} empty={items.length === 0}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={items} margin={{ left: -16, right: 8, top: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 6" stroke="#ecebf6" vertical={false} />
                <XAxis
                  dataKey="member_name"
                  tick={{ fontSize: 10, fill: '#45566f' }}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                  angle={-18}
                  textAnchor="end"
                  height={54}
                  tickFormatter={(value) => value.split(' ')[0]}
                />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 10.5, fill: '#96a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip suffix="%" />} cursor={{ fill: '#f7f5ff' }} />
                <Bar dataKey="completion_rate" name="Completion" radius={[6, 6, 0, 0]} barSize={30}>
                  {items.map((entry, index) => <Cell key={entry.user_id} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <section className="card overflow-hidden">
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>Team member</th><th>Assigned</th><th>Completed</th><th>In progress</th><th>Review</th><th>Overdue</th><th className="w-[20%]">Completion rate</th></tr>
                </thead>
                <tbody>
                  {items.map((row) => (
                    <tr key={row.user_id}>
                      <td>
                        <p className="font-semibold text-ink-800">{row.member_name}</p>
                        <p className="text-[10.5px] text-ink-400">{row.email}</p>
                      </td>
                      <td>{row.total_tasks}</td>
                      <td className="text-emerald-600">{row.completed_tasks}</td>
                      <td>{row.in_progress_tasks}</td>
                      <td>{row.review_tasks}</td>
                      <td className={Number(row.overdue_tasks) ? 'font-semibold text-rose-600' : ''}>{row.overdue_tasks}</td>
                      <td>
                        <div className="flex items-center gap-2">
                          <ProgressBar value={row.completion_rate} height="h-1.5" tone={Number(row.completion_rate) >= 60 ? 'emerald' : 'brand'} />
                          <span className="w-10 shrink-0 text-right text-[11px] font-semibold text-ink-500">{row.completion_rate}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {items.length === 0 && <div className="p-5"><EmptyState icon={TrendingUp} title="No member data" /></div>}
          </section>
        </div>
      )}

      {active.key === 'teams' && data && (
        <div className="space-y-4">
          <ChartCard title="Team productivity" subtitle="Completion rate per team" height={260} empty={items.length === 0}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={items} margin={{ left: -16, right: 8, top: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 6" stroke="#ecebf6" vertical={false} />
                <XAxis dataKey="team_name" tick={{ fontSize: 10.5, fill: '#45566f' }} axisLine={false} tickLine={false} interval={0} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 10.5, fill: '#96a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip suffix="%" />} cursor={{ fill: '#f7f5ff' }} />
                <Bar dataKey="completion_rate" name="Completion" radius={[6, 6, 0, 0]} barSize={36}>
                  {items.map((entry, index) => <Cell key={entry.team_id} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <section className="card overflow-hidden">
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Team</th><th>Members</th><th>Tasks</th><th>Completed</th><th>Overdue</th><th>Completion rate</th></tr></thead>
                <tbody>
                  {items.map((row) => (
                    <tr key={row.team_id}>
                      <td className="font-semibold text-ink-800">{row.team_name}</td>
                      <td>{row.members}</td>
                      <td>{row.total_tasks}</td>
                      <td className="text-emerald-600">{row.completed_tasks}</td>
                      <td className={Number(row.overdue_tasks) ? 'font-semibold text-rose-600' : ''}>{row.overdue_tasks}</td>
                      <td className="font-semibold text-brand-700">{row.completion_rate}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {active.key === 'activity' && data && (
        <div className="space-y-4">
          <ChartCard title="Actions per day" subtitle={`${formatDate(data.range.from)} → ${formatDate(data.range.to)}`} height={260} empty={daily.length === 0}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={daily} margin={{ left: -16, right: 8, top: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="reportActivity" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.32} />
                    <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 6" stroke="#ecebf6" vertical={false} />
                <XAxis dataKey="day" tickFormatter={formatShortDate} tick={{ fontSize: 10, fill: '#96a3b8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10.5, fill: '#96a3b8' }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip content={<ChartTooltip suffix=" actions" />} labelFormatter={formatShortDate} />
                <Area type="monotone" dataKey="actions" name="Actions" stroke="#7c3aed" strokeWidth={2.2} fill="url(#reportActivity)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="card overflow-hidden">
              <div className="border-b border-line px-5 py-4">
                <h2 className="section-title">Most active users</h2>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>User</th><th>Role</th><th>Actions</th></tr></thead>
                  <tbody>
                    {(data.per_user || []).map((row) => (
                      <tr key={row.user_id}>
                        <td className="font-semibold text-ink-800">{row.name}</td>
                        <td className="capitalize">{row.role.replace('_', ' ')}</td>
                        <td className="font-semibold text-brand-700">{row.actions}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="card p-5">
              <h2 className="section-title mb-3">Actions by entity</h2>
              <ul className="space-y-2.5">
                {(data.by_entity || []).map((row) => (
                  <li key={row.entity_type || 'none'} className="flex items-center justify-between text-[12.5px]">
                    <span className="capitalize text-ink-500">{row.entity_type || 'unclassified'}</span>
                    <span className="font-bold text-ink-800">{row.count}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}

      {!data && loading && <div className="card p-6"><InlineLoader label="Building report…" /></div>}
    </div>
  )
}
