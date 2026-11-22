import { useEffect, useState } from 'react'
import {
  CalendarDays, CheckCircle2, FolderKanban, Pencil, Plus, Trash2, TrendingUp, Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import ProjectFormModal from '../components/forms/ProjectFormModal'
import Avatar from '../components/ui/Avatar'
import { ProjectStatusBadge } from '../components/ui/Badge'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import EmptyState from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/Feedback'
import PageHeader from '../components/ui/PageHeader'
import Pagination from '../components/ui/Pagination'
import ProgressBar from '../components/ui/ProgressBar'
import SearchInput from '../components/ui/SearchInput'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useDebounced, useResource } from '../hooks/useApi'
import {
  daysFromToday, dueLabel, formatDate, percent, PROJECT_STATUSES, PROJECT_STATUS_META,
} from '../lib/format'
import { projectVisual } from '../lib/projectVisual'
import { api } from '../services/api'
import { prefetchProject } from '../services/prefetch'

export default function Projects() {
  const { user } = useAuth()
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [sort, setSort] = useState('newest')
  const [page, setPage] = useState(1)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)

  const debouncedSearch = useDebounced(search, 300)
  const { data, loading, error, reload } = useResource(
    () => api.get('/projects', { search: debouncedSearch, status, sort, page, per_page: 9 }),
    [debouncedSearch, status, sort, page],
  )

  const items = data?.items || []

  // Open the first cards' detail pages in the background.
  useEffect(() => {
    const visible = data?.items || []
    visible.slice(0, 3).forEach((project) => prefetchProject(project.project_id))
  }, [data])

  const confirmDelete = async () => {
    if (!deleting) return
    setBusy(true)
    try {
      const response = await api.delete(`/projects/${deleting.project_id}`)
      toast.success(response.message || 'Project deleted.')
      setDeleting(null)
      if (items.length === 1 && page > 1) setPage(page - 1)
      else reload()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  const filtersActive = Boolean(search || status || sort !== 'newest')

  return (
    <div className="fade-in">
      <PageHeader
        icon={FolderKanban}
        title="Projects"
        subtitle="Every initiative, its health and the teams behind it."
        actions={(
          <button type="button" className="btn-primary" onClick={() => { setEditing(null); setShowForm(true) }}>
            <Plus size={15} /> New project
          </button>
        )}
      />

      <div className="card mb-4 flex flex-col gap-2 p-3 lg:flex-row lg:items-center">
        <SearchInput
          value={search}
          onChange={(value) => { setSearch(value); setPage(1) }}
          placeholder="Search projects by name or description…"
          className="flex-1"
        />
        <div className="flex flex-wrap items-center gap-2">
          <select
            className="field !w-auto !py-2 text-[12.5px]"
            value={status}
            onChange={(event) => { setStatus(event.target.value); setPage(1) }}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            {PROJECT_STATUSES.map((option) => (
              <option key={option} value={option}>{PROJECT_STATUS_META[option].label}</option>
            ))}
          </select>
          <select
            className="field !w-auto !py-2 text-[12.5px]"
            value={sort}
            onChange={(event) => { setSort(event.target.value); setPage(1) }}
            aria-label="Sort projects"
          >
            <option value="newest">Newest first</option>
            <option value="deadline">Deadline</option>
            <option value="progress">Progress</option>
            <option value="name">Name (A–Z)</option>
            <option value="status">Status</option>
          </select>
          {filtersActive && (
            <button
              type="button"
              className="btn-ghost"
              onClick={() => { setSearch(''); setStatus(''); setSort('newest'); setPage(1) }}
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {error && <ErrorState error={error} onRetry={reload} />}

      {loading && !data && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="card h-[236px] p-5">
              <div className="skeleton h-4 w-24" />
              <div className="skeleton mt-4 h-6 w-3/4" />
              <div className="skeleton mt-2 h-3 w-full" />
              <div className="skeleton mt-1.5 h-3 w-2/3" />
              <div className="skeleton mt-6 h-2 w-full" />
              <div className="skeleton mt-5 h-8 w-full" />
            </div>
          ))}
        </div>
      )}

      {!loading && items.length === 0 && (
        <EmptyState
          icon={FolderKanban}
          title={filtersActive ? 'No projects match your filters' : 'No projects yet'}
          description={
            filtersActive
              ? 'Try a different search term or clear the filters.'
              : 'Create your first project to start planning work and assigning tasks.'
          }
          action={!filtersActive && (
            <button type="button" className="btn-primary" onClick={() => setShowForm(true)}>
              <Plus size={15} /> Create project
            </button>
          )}
        />
      )}

      {items.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((project) => {
            const canEdit = ['admin', 'manager'].includes(user?.role)
              || project.manager_id === user?.user_id
              || project.created_by === user?.user_id
            const days = daysFromToday(project.deadline)
            const late = project.status !== 'completed' && days !== null && days < 0
            const visual = projectVisual(project)
            return (
              <article key={project.project_id} className="card card-hover flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <span className={`grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br ${visual.gradient} text-white shadow-md shadow-brand-500/25`}>
                    <visual.Icon size={18} />
                  </span>
                  <div className="flex items-center gap-1.5">
                    <ProjectStatusBadge status={project.status} />
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          className="grid h-7 w-7 place-items-center rounded-lg text-ink-300 transition-colors hover:bg-lav-100 hover:text-brand-700"
                          onClick={() => { setEditing(project); setShowForm(true) }}
                          aria-label={`Edit ${project.project_name}`}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="grid h-7 w-7 place-items-center rounded-lg text-ink-300 transition-colors hover:bg-rose-50 hover:text-rose-600"
                          onClick={() => setDeleting(project)}
                          aria-label={`Delete ${project.project_name}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <Link
                  to={`/projects/${project.project_id}`}
                  className="mt-3 block"
                  onMouseEnter={() => prefetchProject(project.project_id)}
                  onFocus={() => prefetchProject(project.project_id)}
                >
                  <h2 className="truncate text-[15px] font-bold text-ink-900 transition-colors hover:text-brand-700">
                    {project.project_name}
                  </h2>
                </Link>
                <p className="mt-1 line-clamp-2 min-h-[34px] text-[12px] leading-relaxed text-ink-400">
                  {project.description || 'No description provided.'}
                </p>

                <div className="mt-4">
                  <ProgressBar
                    value={project.progress}
                    label="Progress"
                    showValue
                    tone={project.status === 'completed' ? 'emerald' : 'brand'}
                  />
                </div>

                <div className="mt-3.5 grid grid-cols-3 gap-2 rounded-xl bg-mist px-3 py-2.5 text-center">
                  <div>
                    <p className="text-[15px] font-extrabold text-ink-900">{project.task_count ?? 0}</p>
                    <p className="text-[9.5px] uppercase tracking-[0.06em] text-ink-400">Tasks</p>
                  </div>
                  <div className="border-x border-line">
                    <p className="text-[15px] font-extrabold text-emerald-600">{project.completed_tasks ?? 0}</p>
                    <p className="text-[9.5px] uppercase tracking-[0.06em] text-ink-400">Done</p>
                  </div>
                  <div>
                    <p className={`text-[15px] font-extrabold ${Number(project.overdue_tasks) ? 'text-rose-600' : 'text-ink-900'}`}>
                      {project.overdue_tasks ?? 0}
                    </p>
                    <p className="text-[9.5px] uppercase tracking-[0.06em] text-ink-400">Overdue</p>
                  </div>
                </div>

                <div className="mt-auto flex items-center justify-between gap-2 pt-3.5">
                  <span className="flex min-w-0 items-center gap-2">
                    <Avatar name={project.manager_name || 'Unassigned'} size="xs" />
                    <span className="truncate text-[11px] text-ink-500">
                      {project.manager_name || 'No manager'}
                    </span>
                  </span>
                  <span className={`flex shrink-0 items-center gap-1 text-[11px] font-medium ${late ? 'text-rose-600' : 'text-ink-400'}`}>
                    <CalendarDays size={12} /> {late ? `Overdue · ${formatDate(project.deadline)}` : dueLabel({ ...project, deadline: project.deadline })}
                  </span>
                </div>

                {project.team_names && (
                  <p className="mt-2 flex items-center gap-1 truncate text-[10.5px] text-ink-300">
                    <Users size={11} /> {project.team_names}
                  </p>
                )}
              </article>
            )
          })}
        </div>
      )}

      {data && data.total > 0 && (
        <div className="card mt-4">
          <Pagination
            page={data.page}
            perPage={data.per_page}
            total={data.total}
            onChange={setPage}
          />
        </div>
      )}

      <ProjectFormModal
        open={showForm}
        project={editing}
        onClose={() => setShowForm(false)}
        onSaved={() => reload()}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        busy={busy}
        title="Delete project?"
        message={`“${deleting?.project_name}” and all of its tasks, comments and files will be permanently removed.`}
        confirmLabel="Delete project"
      />
    </div>
  )
}
