import {
  Activity, CheckCircle2, ClipboardList, FolderKanban, Layers, UserCheck, UserCog,
  UserRound, UsersRound,
} from 'lucide-react'
import {
  Area, AreaChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts'
import { Link } from 'react-router-dom'

import ChartCard, { ChartTooltip } from '../components/charts/ChartCard'
import ActivityFeed from '../components/dashboard/ActivityFeed'
import DashboardHeader from '../components/dashboard/DashboardHeader'
import { ProjectStatusBadge } from '../components/ui/Badge'
import EmptyState from '../components/ui/EmptyState'
import { ErrorState, LoadingBlock } from '../components/ui/Feedback'
import ProgressBar from '../components/ui/ProgressBar'
import StatCard from '../components/ui/StatCard'
import { useResource } from '../hooks/useApi'
import { CHART_COLORS, formatNumber, formatShortDate, percent } from '../lib/format'
import { api } from '../services/api'

const ROLE_LABELS = {
  admin: 'Admins', manager: 'Managers', project_lead: 'Team leads', team_member: 'Team members',
}
const ROLE_FILLS = {
  admin: '#0b1220', manager: '#7c3aed', project_lead: '#6366f1', team_member: '#a5b1fc',
}
const STATUS_FILLS = {
  'To Do': '#c3cbd9', 'In Progress': '#6366f1', 'Under Review': '#f59e0b', Completed: '#10b981',
}

export default function AdminDashboard() {
  const { data, loading, error, reload } = useResource(() => api.get('/dashboard'), [])

  if (loading && !data) return <LoadingBlock label="Loading system overview…" rows={5} />
  if (error) return <ErrorState error={error} onRetry={reload} />
  if (!data) return null

  const stats = data.stats || {}
  const activity = data.system_activity || []
  const hasActivity = activity.some((point) => point.count > 0)
  const roles = (data.role_distribution || []).map((row) => ({
    ...row,
    name: ROLE_LABELS[row.role] || row.role,
    fill: ROLE_FILLS[row.role] || '#6366f1',
  }))
  const statusData = (data.status_distribution || []).filter((row) => row.count > 0)

  return (
    <div className="fade-in">
      <DashboardHeader
        subtitle={`${formatNumber(stats.total_users)} users across ${formatNumber(stats.total_teams)} teams, overseeing ${formatNumber(stats.total_projects)} projects.`}
        actions={(
          <>
            <Link to="/activity" className="btn-ghost">
              <Activity size={15} /> Activity log
            </Link>
            <Link to="/users" className="btn-primary">
              <UserCog size={15} /> Manage users
            </Link>
          </>
        )}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total users" value={formatNumber(stats.total_users)} icon={UsersRound} tone="brand" hint={`${formatNumber(stats.active_users)} active`} />
        <StatCard label="Team leads" value={formatNumber(stats.total_managers)} icon={UserCog} tone="ink" hint="Running projects" />
        <StatCard label="Team members" value={formatNumber(stats.total_members)} icon={UserRound} tone="ink" hint="Doing the tasks" />
        <StatCard label="Teams" value={formatNumber(stats.total_teams)} icon={Layers} tone="emerald" hint="Cross-functional" />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Projects" value={formatNumber(stats.total_projects)} icon={FolderKanban} tone="brand" hint={`${formatNumber(stats.completed_tasks)} tasks delivered`} />
        <StatCard label="Total tasks" value={formatNumber(stats.total_tasks)} icon={ClipboardList} tone="ink" hint={`${formatNumber(stats.overdue_tasks)} overdue`} />
        <StatCard label="Active users" value={formatNumber(stats.active_users)} icon={UserCheck} tone="emerald" progress={stats.total_users ? (stats.active_users / stats.total_users) * 100 : 0} hint="Can sign in" />
        <StatCard label="Inactive users" value={formatNumber(stats.inactive_users)} icon={UserRound} tone="rose" hint="Access disabled" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <ChartCard
          title="System activity"
          subtitle="Actions logged over the last 14 days"
          height={250}
          empty={!hasActivity}
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={activity} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="activityFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#6366f1" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 6" stroke="#ecebf6" vertical={false} />
              <XAxis
                dataKey="day"
                tickFormatter={(value) => formatShortDate(value)}
                tick={{ fontSize: 10.5, fill: '#96a3b8' }}
                axisLine={false}
                tickLine={false}
                interval={1}
              />
              <YAxis tick={{ fontSize: 10.5, fill: '#96a3b8' }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip content={<ChartTooltip suffix=" actions" />} labelFormatter={(value) => formatShortDate(value)} />
              <Area
                type="monotone"
                dataKey="count"
                name="Actions"
                stroke="#4f46e5"
                strokeWidth={2.4}
                fill="url(#activityFill)"
                dot={false}
                activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff' }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Users by role" subtitle="Access distribution" height={250} empty={roles.length === 0}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={roles} dataKey="count" nameKey="name" innerRadius="52%" outerRadius="82%" paddingAngle={3} stroke="none">
                {roles.map((entry) => <Cell key={entry.role} fill={entry.fill} />)}
              </Pie>
              <Tooltip content={<ChartTooltip suffix=" users" />} />
              <Legend
                verticalAlign="bottom"
                height={28}
                iconType="circle"
                iconSize={7}
                formatter={(value) => <span style={{ fontSize: 11, color: '#45566f' }}>{value}</span>}
              />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <h2 className="section-title">Project statistics</h2>
              <p className="mt-0.5 text-[11.5px] text-ink-400">Health of every active project</p>
            </div>
            <Link to="/projects" className="text-[11.5px] font-semibold text-brand-600 hover:text-brand-700">
              All projects
            </Link>
          </div>
          {(data.project_stats || []).length === 0 ? (
            <div className="p-5">
              <EmptyState icon={FolderKanban} title="No projects yet" />
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Project</th>
                    <th>Project lead</th>
                    <th>Status</th>
                    <th>Deadline</th>
                    <th className="w-[26%]">Progress</th>
                  </tr>
                </thead>
                <tbody>
                  {data.project_stats.map((project) => (
                    <tr key={project.project_id}>
                      <td>
                        <Link to={`/projects/${project.project_id}`} className="font-semibold text-ink-800 hover:text-brand-700">
                          {project.project_name}
                        </Link>
                        <p className="text-[10.5px] text-ink-400">
                          {project.completed_tasks || 0}/{project.total_tasks || 0} tasks
                        </p>
                      </td>
                      <td className="whitespace-nowrap text-[12px]">{project.manager_name || '—'}</td>
                      <td><ProjectStatusBadge status={project.status} /></td>
                      <td className="whitespace-nowrap text-[12px]">{formatShortDate(project.deadline)}</td>
                      <td>
                        <div className="flex items-center gap-2">
                          <ProgressBar value={project.progress} height="h-1.5" tone={project.status === 'completed' ? 'emerald' : 'brand'} />
                          <span className="w-9 shrink-0 text-right text-[11px] font-semibold text-ink-600">
                            {percent(project.progress)}
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="space-y-4">
          <ChartCard title="Task status" subtitle="Across all projects" height={170} empty={statusData.length === 0}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusData} dataKey="count" nameKey="status" innerRadius="55%" outerRadius="85%" paddingAngle={3} stroke="none">
                  {statusData.map((entry) => <Cell key={entry.status} fill={STATUS_FILLS[entry.status]} />)}
                </Pie>
                <Tooltip content={<ChartTooltip suffix=" tasks" />} />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>

          <section className="card p-5">
            <h2 className="section-title mb-3">Task breakdown</h2>
            <ul className="space-y-2.5">
              {data.status_distribution.map((item) => (
                <li key={item.status} className="flex items-center justify-between text-[12px]">
                  <span className="flex items-center gap-2 text-ink-500">
                    <span className="h-2 w-2 rounded-full" style={{ background: STATUS_FILLS[item.status] }} />
                    {item.status}
                  </span>
                  <span className="font-bold text-ink-800">{item.count}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="section-title">Recent system activity</h2>
              <p className="mt-0.5 text-[11.5px] text-ink-400">Every action is recorded</p>
            </div>
            <Link to="/activity" className="text-[11.5px] font-semibold text-brand-600 hover:text-brand-700">
              Full log
            </Link>
          </div>
          <ActivityFeed items={data.recent_activity || []} />
        </section>

        <section className="card p-5">
          <h2 className="section-title mb-4">Workspace totals</h2>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Comments', value: stats.total_comments, icon: ClipboardList },
              { label: 'Attachments', value: stats.total_attachments, icon: Layers },
              { label: 'Completed tasks', value: stats.completed_tasks, icon: CheckCircle2 },
              { label: 'Overdue tasks', value: stats.overdue_tasks, icon: Activity },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-line bg-mist px-3.5 py-3">
                <item.icon size={15} className="text-brand-500" />
                <p className="mt-2 text-[19px] font-extrabold text-ink-900">{formatNumber(item.value)}</p>
                <p className="text-[10.5px] uppercase tracking-[0.06em] text-ink-400">{item.label}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 rounded-xl bg-brand-50 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-brand-700">
            Deactivating a user immediately blocks their sign-in while keeping their history intact.
          </p>
        </section>
      </div>
    </div>
  )
}
