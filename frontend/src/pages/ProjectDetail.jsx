import { useEffect, useState } from 'react'
import {
  AlertTriangle, ArrowLeft, CalendarDays, CheckCircle2, ClipboardList,
  Pencil, Plus, Trash2, TrendingUp, Users,
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import ProjectFormModal from '../components/forms/ProjectFormModal'
import TaskFormModal from '../components/forms/TaskFormModal'
import Avatar from '../components/ui/Avatar'
import { PriorityBadge, ProjectStatusBadge, StatusBadge } from '../components/ui/Badge'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import EmptyState from '../components/ui/EmptyState'
import { ErrorState, LoadingBlock } from '../components/ui/Feedback'
import ProgressBar from '../components/ui/ProgressBar'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useResource } from '../hooks/useApi'
import {
  dueLabel, formatDate, isOverdue, percent, PROJECT_STATUS_META, relativeTime,
} from '../lib/format'
import { projectVisual } from '../lib/projectVisual'
import { api } from '../services/api'
import { prefetchTaskDetails } from '../services/prefetch'

const TABS = ['Overview', 'Tasks', 'Team']

export default function ProjectDetail() {
  const { projectId } = useParams()
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [tab, setTab] = useState('Overview')
  const [showEdit, setShowEdit] = useState(false)
  const [showTaskForm, setShowTaskForm] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)

  const { data: project, loading, error, reload } = useResource(
    () => api.get(`/projects/${projectId}`),
    [projectId],
  )

  // Warm the task drawers for this project's rows.
  useEffect(() => {
    const list = project?.tasks || []
    if (list.length) prefetchTaskDetails(list.map((task) => task.task_id))
  }, [project])

  if (loading && !project) return <LoadingBlock label="Loading project…" rows={5} />
  if (error) return <ErrorState error={error} onRetry={reload} />
  if (!project) return null

  const canManage = ['admin', 'manager'].includes(user?.role)
    || project.manager_id === user?.user_id
    || project.created_by === user?.user_id
  const visual = projectVisual(project)
  const tasks = project.tasks || []
  const members = project.members || []
  const breakdown = project.member_breakdown || []

  const handleDelete = async () => {
    setBusy(true)
    try {
      const response = await api.delete(`/projects/${project.project_id}`)
      toast.success(response.message || 'Project deleted.')
      navigate('/projects')
    } catch (err) {
      toast.error(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="fade-in">
      <Link
        to="/projects"
        className="mb-4 inline-flex items-center gap-1.5 text-[12px] font-semibold text-ink-400 transition-colors hover:text-brand-700"
      >
        <ArrowLeft size={14} /> Back to projects
      </Link>

      <div className="card relative overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-r from-brand-50 via-lav-100 to-transparent" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <ProjectStatusBadge status={project.status} />
              <span className="chip bg-mist text-ink-500">
                <CalendarDays size={11} /> {formatDate(project.start_date)} → {formatDate(project.deadline)}
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-3">
              <span className={`relative grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br ${visual.gradient} text-white shadow-md shadow-brand-500/20 ring-1 ring-white/30`}>
                <visual.Icon size={19} className="relative drop-shadow-sm" />
              </span>
              <h1 className="text-[24px] font-extrabold tracking-tight text-ink-900">
                {project.project_name}
              </h1>
            </div>
            <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-ink-500">
              {project.description || 'No description provided for this project.'}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-[11.5px] text-ink-500">
              <span className="flex items-center gap-1.5">
                <Avatar name={project.manager_name || 'Unassigned'} size="xs" />
                {project.manager_name || 'No manager assigned'}
              </span>
              <span className="flex items-center gap-1.5">
                <Users size={13} /> {project.team_names || 'No teams assigned'}
              </span>
              <span className="flex items-center gap-1.5">
                <ClipboardList size={13} /> {project.task_count} tasks
              </span>
            </div>
          </div>

          {canManage && (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="btn-ghost" onClick={() => setShowEdit(true)}>
                <Pencil size={14} /> Edit
              </button>
              <button type="button" className="btn-ghost !text-rose-600 hover:!border-rose-200 hover:!bg-rose-50" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={14} /> Delete
              </button>
              <button type="button" className="btn-primary" onClick={() => setShowTaskForm(true)}>
                <Plus size={14} /> Add task
              </button>
            </div>
          )}
        </div>

        <div className="relative mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Progress', value: percent(project.progress), tone: 'text-brand-700', icon: TrendingUp },
            { label: 'Completed', value: `${project.completed_tasks}/${project.task_count}`, tone: 'text-emerald-600', icon: CheckCircle2 },
            { label: 'Overdue', value: project.overdue_tasks, tone: Number(project.overdue_tasks) ? 'text-rose-600' : 'text-ink-800', icon: AlertTriangle },
            { label: 'Deadline', value: formatDate(project.deadline), tone: 'text-ink-800', icon: CalendarDays },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-line bg-white/80 px-3.5 py-3 backdrop-blur">
              <item.icon size={14} className="text-brand-500" />
              <p className={`mt-1.5 text-[17px] font-extrabold ${item.tone}`}>{item.value}</p>
              <p className="text-[10px] uppercase tracking-[0.07em] text-ink-400">{item.label}</p>
            </div>
          ))}
        </div>
        <div className="relative mt-3">
          <ProgressBar value={project.progress} height="h-2" tone={project.status === 'completed' ? 'emerald' : 'brand'} />
        </div>
      </div>

      <div className="mt-4 flex gap-1 overflow-x-auto rounded-xl border border-line bg-white p-1">
        {TABS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={`rounded-lg px-3.5 py-2 text-[12.5px] font-semibold transition-colors ${
              tab === item ? 'bg-brand-50 text-brand-700' : 'text-ink-400 hover:bg-lav-50 hover:text-ink-700'
            }`}
          >
            {item}
            {item === 'Tasks' && <span className="ml-1.5 text-[10.5px] text-ink-400">{tasks.length}</span>}
            {item === 'Team' && <span className="ml-1.5 text-[10.5px] text-ink-400">{members.length}</span>}
          </button>
        ))}
      </div>

      {tab === 'Overview' && (
        <div className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <section className="card p-5">
            <h2 className="section-title mb-3">Delivery snapshot</h2>
            <dl className="space-y-3 text-[12.5px]">
              {[
                ['Status', PROJECT_STATUS_META[project.status]?.label],
                ['Start date', formatDate(project.start_date)],
                ['Deadline', formatDate(project.deadline)],
                ['Project manager', project.manager_name || 'Unassigned'],
                ['Teams', project.team_names || 'None assigned'],
                ['Created', relativeTime(project.created_at)],
              ].map(([label, value]) => (
                <div key={label} className="flex items-start justify-between gap-4 border-b border-line/60 pb-2.5 last:border-0 last:pb-0">
                  <dt className="text-ink-400">{label}</dt>
                  <dd className="text-right font-semibold text-ink-800">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="card p-5">
            <h2 className="section-title mb-3">Member workload</h2>
            {breakdown.length === 0 ? (
              <EmptyState icon={Users} title="No task assignments" description="Assign tasks to see per-member workload." />
            ) : (
              <ul className="space-y-3">
                {breakdown.map((member) => {
                  const total = Number(member.total_tasks || 0)
                  const done = Number(member.completed_tasks || 0)
                  return (
                    <li key={`${member.user_id}-${member.name}`}>
                      <div className="mb-1 flex items-center justify-between text-[12px]">
                        <span className="flex items-center gap-2 text-ink-700">
                          <Avatar name={member.name} size="xs" /> {member.name}
                        </span>
                        <span className="font-semibold text-ink-500">{done}/{total}</span>
                      </div>
                      <ProgressBar value={total ? (done / total) * 100 : 0} height="h-1.5" tone="brand" />
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>
      )}

      {tab === 'Tasks' && (
        <section className="card mt-4 overflow-hidden">
          {tasks.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={ClipboardList}
                title="No tasks in this project yet"
                description={canManage ? 'Break the work down into assignable tasks.' : 'Tasks will appear here once the manager adds them.'}
                action={canManage && (
                  <button type="button" className="btn-primary" onClick={() => setShowTaskForm(true)}>
                    <Plus size={14} /> Add the first task
                  </button>
                )}
              />
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Task</th>
                    <th>Assignee</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Deadline</th>
                    <th>Progress</th>
                  </tr>
                </thead>
                <tbody>
                  {tasks.map((task) => (
                    <tr
                      key={task.task_id}
                      className="cursor-pointer"
                      onClick={() => navigate(`/tasks?task=${task.task_id}`)}
                    >
                      <td>
                        <span className="block max-w-[280px] truncate font-semibold text-ink-800">{task.title}</span>
                        <span className="text-[10.5px] text-ink-400">{task.comment_count} comments · {task.attachment_count} files</span>
                      </td>
                      <td className="whitespace-nowrap">
                        {task.assignee_name ? (
                          <span className="flex items-center gap-2">
                            <Avatar name={task.assignee_name} size="xs" />
                            <span className="text-[12px]">{task.assignee_name}</span>
                          </span>
                        ) : (
                          <span className="text-[12px] text-ink-300">Unassigned</span>
                        )}
                      </td>
                      <td><PriorityBadge priority={task.priority} /></td>
                      <td><StatusBadge status={task.status} /></td>
                      <td className={`whitespace-nowrap text-[12px] ${isOverdue(task) ? 'font-semibold text-rose-600' : ''}`}>
                        {dueLabel(task)}
                      </td>
                      <td className="w-[16%]">
                        <div className="flex items-center gap-2">
                          <ProgressBar value={task.progress} height="h-1.5" />
                          <span className="w-8 shrink-0 text-right text-[11px] font-semibold text-ink-500">{task.progress}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === 'Team' && (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <section className="card overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <h2 className="section-title">Project members</h2>
              <p className="mt-0.5 text-[11.5px] text-ink-400">People in the teams attached to this project</p>
            </div>
            {members.length === 0 ? (
              <div className="p-5">
                <EmptyState icon={Users} title="No members" description="Assign teams to this project to bring members in." />
              </div>
            ) : (
              <ul className="divide-y divide-line/70">
                {members.map((member) => (
                  <li key={member.user_id} className="flex items-center gap-3 px-5 py-3">
                    <Avatar name={member.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-semibold text-ink-800">{member.name}</p>
                      <p className="truncate text-[10.5px] text-ink-400">{member.job_title || member.email}</p>
                    </div>
                    <span className="chip bg-mist text-ink-500">{member.role === 'project_lead' ? 'Project lead' : 'Team Member'}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5">
            <h2 className="section-title mb-3">Assigned teams</h2>
            {(project.teams || []).length === 0 ? (
              <p className="text-[12.5px] text-ink-400">No teams are attached to this project.</p>
            ) : (
              <ul className="space-y-2">
                {project.teams.map((team) => (
                  <li key={team.team_id} className="flex items-center justify-between rounded-xl border border-line bg-mist px-3.5 py-2.5">
                    <span className="text-[12.5px] font-semibold text-ink-800">{team.team_name}</span>
                    <Users size={14} className="text-brand-500" />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      <ProjectFormModal
        open={showEdit}
        project={project}
        onClose={() => setShowEdit(false)}
        onSaved={() => reload()}
      />
      <TaskFormModal
        open={showTaskForm}
        defaultProjectId={project.project_id}
        onClose={() => setShowTaskForm(false)}
        onSaved={() => reload()}
      />
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        busy={busy}
        title="Delete project?"
        message={`“${project.project_name}” and all of its tasks, comments and files will be permanently removed.`}
        confirmLabel="Delete project"
      />
    </div>
  )
}
