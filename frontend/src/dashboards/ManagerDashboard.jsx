import {
  AlertTriangle, BarChart3, CheckCircle2, ClipboardList, Clock3, FolderKanban, Layers,
  Plus, TrendingUp, UsersRound,
} from 'lucide-react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { Link } from 'react-router-dom'

import ChartCard, { ChartTooltip } from '../components/charts/ChartCard'
import ActivityFeed from '../components/dashboard/ActivityFeed'
import DashboardHeader from '../components/dashboard/DashboardHeader'
import DeadlineList from '../components/dashboard/DeadlineList'
import Avatar from '../components/ui/Avatar'
import { ProjectStatusBadge } from '../components/ui/Badge'
import EmptyState from '../components/ui/EmptyState'
import { ErrorState, LoadingBlock } from '../components/ui/Feedback'
import ProgressBar from '../components/ui/ProgressBar'
import StatCard from '../components/ui/StatCard'
import { useResource } from '../hooks/useApi'
import { formatNumber, formatShortDate, percent, STATUS_META } from '../lib/format'
import { api } from '../services/api'

const STATUS_FILLS = {
  'To Do': '#c3cbd9', 'In Progress': '#6366f1', 'Under Review': '#f59e0b', Completed: '#10b981',
}

/**
 * Manager dashboard: programme-wide visibility. A manager oversees every
 * project, team and task (but does not administer user accounts).
 */
export default function ManagerDashboard() {
  const { data, loading, error, reload } = useResource(() => api.get('/dashboard'), [])

  if (loading && !data) return <LoadingBlock label="Loading workspace overview…" rows={5} />
  if (error) return <ErrorState error={error} onRetry={reload} />
  if (!data) return null

  const stats = data.stats || {}
  const statusData = (data.status_distribution || []).filter((item) => item.count > 0)
  const projects = data.project_progress || []
  const contributions = data.member_contributions || []

  return (
    <div className="fade-in">
      <DashboardHeader
        subtitle={`Overseeing ${formatNumber(stats.total_projects)} projects, ${formatNumber(stats.total_tasks)} tasks and ${formatNumber(stats.total_teams)} teams with ${formatNumber(stats.total_members)} people.`}
        actions={(
          <>
            <Link to="/reports" className="btn-ghost">
              <BarChart3 size={15} /> Reports
            </Link>
            <Link to="/projects" className="btn-primary">
              <Plus size={15} /> New project
            </Link>
          </>
        )}
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active projects" value={formatNumber(stats.active_projects)} icon={FolderKanban} tone="brand" hint={`${formatNumber(stats.total_projects)} in total`} />
        <StatCard label="Total tasks" value={formatNumber(stats.total_tasks)} icon={ClipboardList} tone="ink" hint={`${formatNumber(stats.pending_tasks)} still open`} />
        <StatCard label="Completed tasks" value={formatNumber(stats.completed_tasks)} icon={CheckCircle2} tone="emerald" hint="Signed off" />
        <StatCard label="Overdue tasks" value={formatNumber(stats.overdue_tasks)} icon={AlertTriangle} tone="rose" hint="Past deadline" />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Overall progress" value={percent(stats.overall_progress)} icon={TrendingUp} tone="brand" progress={Number(stats.overall_progress || 0)} hint="Across every task" />
        <StatCard label="Teams" value={formatNumber(stats.total_teams)} icon={Layers} tone="emerald" hint="Cross-functional" />
        <StatCard label="Team members" value={formatNumber(stats.total_members)} icon={UsersRound} tone="ink" hint="Active contributors" />
        <StatCard label="Planning stage" value={formatNumber(stats.planning_projects)} icon={Clock3} tone="amber" hint="Not started yet" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.35fr]">
        <ChartCard
          title="Task status distribution"
          subtitle="Where work stands across the workspace"
          height={240}
          empty={statusData.length === 0}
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

        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <h2 className="section-title">Project portfolio</h2>
              <p className="mt-0.5 text-[11.5px] text-ink-400">Deadline order, with owner and progress</p>
            </div>
            <Link to="/projects" className="text-[11.5px] font-semibold text-brand-600 hover:text-brand-700">
              View all
            </Link>
          </div>
          {projects.length === 0 ? (
            <div className="p-5">
              <EmptyState icon={FolderKanban} title="No projects yet" description="Create a project to start tracking delivery." />
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Project</th>
                    <th>Lead</th>
                    <th>Status</th>
                    <th>Deadline</th>
                    <th className="w-[24%]">Progress</th>
                  </tr>
                </thead>
                <tbody>
                  {projects.map((project) => (
                    <tr key={project.project_id}>
                      <td>
                        <Link to={`/projects/${project.project_id}`} className="font-semibold text-ink-800 hover:text-brand-700">
                          {project.project_name}
                        </Link>
                        <p className="text-[10.5px] text-ink-400">
                          {project.completed_tasks || 0}/{project.total_tasks || 0} tasks
                          {Number(project.overdue_tasks) > 0 && (
                            <span className="ml-1 text-rose-600">· {project.overdue_tasks} overdue</span>
                          )}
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
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="section-title">Upcoming deadlines</h2>
              <p className="mt-0.5 text-[11.5px] text-ink-400">Next two weeks, all projects</p>
            </div>
            <Link to="/calendar" className="text-[11.5px] font-semibold text-brand-600 hover:text-brand-700">
              Calendar
            </Link>
          </div>
          <DeadlineList tasks={data.upcoming_deadlines || []} />
        </section>

        <section className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="section-title">Recent activity</h2>
              <p className="mt-0.5 text-[11.5px] text-ink-400">Latest updates across the workspace</p>
            </div>
            <Link to="/activity" className="text-[11.5px] font-semibold text-brand-600 hover:text-brand-700">
              Full log
            </Link>
          </div>
          <ActivityFeed items={data.recent_activity || []} />
        </section>
      </div>

      <section className="card mt-4 overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <h2 className="section-title">Member workload</h2>
            <p className="mt-0.5 text-[11.5px] text-ink-400">Task load and delivery per person</p>
          </div>
          <Link to="/team" className="text-[11.5px] font-semibold text-brand-600 hover:text-brand-700">
            Teams
          </Link>
        </div>
        {contributions.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={UsersRound} title="No members assigned" description="Add people to teams to see workload here." />
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Team member</th>
                  <th>Assigned</th>
                  <th>Completed</th>
                  <th>Overdue</th>
                  <th className="w-[30%]">Completion</th>
                </tr>
              </thead>
              <tbody>
                {contributions.map((member) => {
                  const total = Number(member.total_tasks || 0)
                  const done = Number(member.completed_tasks || 0)
                  const rate = total ? Math.round((done / total) * 100) : 0
                  return (
                    <tr key={member.user_id}>
                      <td>
                        <span className="flex items-center gap-2.5">
                          <Avatar name={member.name} size="sm" />
                          <span className="font-semibold text-ink-800">{member.name}</span>
                        </span>
                      </td>
                      <td>{total}</td>
                      <td className="font-semibold text-emerald-600">{done}</td>
                      <td className={Number(member.overdue_tasks) ? 'font-semibold text-rose-600' : ''}>
                        {Number(member.overdue_tasks || 0)}
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <ProgressBar value={rate} height="h-1.5" tone={rate >= 60 ? 'emerald' : 'brand'} />
                          <span className="w-9 shrink-0 text-right text-[11px] font-semibold text-ink-600">{rate}%</span>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'In progress', value: stats.in_progress_tasks, tone: 'text-brand-600' },
          { label: 'Under review', value: stats.review_tasks, tone: 'text-amber-600' },
          { label: 'Completed projects', value: stats.completed_projects, tone: 'text-emerald-600' },
          { label: 'Open tasks', value: stats.pending_tasks, tone: 'text-ink-600' },
        ].map((item) => (
          <div key={item.label} className="card flex items-center justify-between px-4 py-3">
            <span className="text-[12px] text-ink-500">{item.label}</span>
            <span className={`text-[16px] font-extrabold ${item.tone}`}>{formatNumber(item.value)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
