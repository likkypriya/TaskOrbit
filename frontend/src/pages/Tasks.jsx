import { useEffect, useState } from 'react'
import { ChevronRight, ClipboardList, Filter, Plus, RotateCcw } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'

import TaskFormModal from '../components/forms/TaskFormModal'
import TaskDrawer from '../components/tasks/TaskDrawer'
import Avatar from '../components/ui/Avatar'
import { PriorityBadge, StatusBadge } from '../components/ui/Badge'
import EmptyState from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/Feedback'
import PageHeader from '../components/ui/PageHeader'
import Pagination from '../components/ui/Pagination'
import ProgressBar from '../components/ui/ProgressBar'
import SearchInput from '../components/ui/SearchInput'
import { useAuth } from '../context/AuthContext'
import { useDebounced, useResource } from '../hooks/useApi'
import { dueLabel, isOverdue, PRIORITIES, STATUSES } from '../lib/format'
import { api } from '../services/api'
import { prefetchTaskDetails } from '../services/prefetch'

export default function Tasks() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()

  const [search, setSearch] = useState(searchParams.get('search') || '')
  const [status, setStatus] = useState('')
  const [priority, setPriority] = useState('')
  const [projectId, setProjectId] = useState('')
  const [sort, setSort] = useState('deadline')
  const [overdueOnly, setOverdueOnly] = useState(false)
  const [page, setPage] = useState(1)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)

  const activeTaskId = searchParams.get('task')
  const debouncedSearch = useDebounced(search, 300)

  const { data, loading, error, reload } = useResource(
    () => api.get('/tasks', {
      search: debouncedSearch,
      status,
      priority,
      project_id: projectId,
      sort,
      overdue: overdueOnly ? 1 : '',
      page,
      per_page: 12,
    }),
    [debouncedSearch, status, priority, projectId, sort, overdueOnly, page],
  )

  const { data: projectData } = useResource(() => api.get('/projects', { per_page: 200 }), [])
  const projects = projectData?.items || []
  const items = data?.items || []

  // Load the drawers for the visible rows ahead of a click.
  useEffect(() => {
    const visible = data?.items || []
    if (visible.length) prefetchTaskDetails(visible.map((task) => task.task_id))
  }, [data])

  useEffect(() => {
    if (searchParams.get('search') === null && search) return
    const fromUrl = searchParams.get('search') || ''
    if (fromUrl !== search && fromUrl) setSearch(fromUrl)
  }, [searchParams])

  const openTask = (taskId) => {
    const next = new URLSearchParams(searchParams)
    next.set('task', String(taskId))
    setSearchParams(next)
  }

  const closeTask = () => {
    const next = new URLSearchParams(searchParams)
    next.delete('task')
    setSearchParams(next, { replace: true })
  }

  const resetFilters = () => {
    setSearch('')
    setStatus('')
    setPriority('')
    setProjectId('')
    setSort('deadline')
    setOverdueOnly(false)
    setPage(1)
    setSearchParams({})
  }

  const filtersActive = Boolean(search || status || priority || projectId || overdueOnly || sort !== 'deadline')

  return (
    <div className="fade-in">
      <PageHeader
        icon={ClipboardList}
        title="Tasks"
        subtitle={
          user?.role === 'team_member'
            ? 'Everything assigned to you, in one list.'
            : user?.role === 'manager'
              ? 'Every task across the workspace, in one list.'
              : 'Track every task across your projects.'
        }
        actions={(
          <button type="button" className="btn-primary" onClick={() => { setEditing(null); setShowForm(true) }}>
            <Plus size={15} /> New task
          </button>
        )}
      />

      <div className="card mb-4 space-y-2.5 p-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <SearchInput
            value={search}
            onChange={(value) => { setSearch(value); setPage(1) }}
            placeholder="Search by title, description or project…"
            className="flex-1"
          />
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1 text-[11.5px] font-semibold text-ink-400 sm:flex">
              <Filter size={13} /> Filters
            </span>
            <label className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-line px-2.5 py-2 text-[11.5px] font-medium text-ink-600 hover:border-brand-200">
              <input
                type="checkbox"
                className="h-3.5 w-3.5 accent-rose-500"
                checked={overdueOnly}
                onChange={(event) => { setOverdueOnly(event.target.checked); setPage(1) }}
              />
              Overdue only
            </label>
            {filtersActive && (
              <button type="button" className="btn-ghost !py-2" onClick={resetFilters}>
                <RotateCcw size={13} /> Reset
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <select
            className="field !py-2 text-[12.5px]"
            value={status}
            onChange={(event) => { setStatus(event.target.value); setPage(1) }}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            {STATUSES.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
          <select
            className="field !py-2 text-[12.5px]"
            value={priority}
            onChange={(event) => { setPriority(event.target.value); setPage(1) }}
            aria-label="Filter by priority"
          >
            <option value="">All priorities</option>
            {PRIORITIES.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
          <select
            className="field !py-2 text-[12.5px]"
            value={projectId}
            onChange={(event) => { setProjectId(event.target.value); setPage(1) }}
            aria-label="Filter by project"
          >
            <option value="">All projects</option>
            {projects.map((project) => (
              <option key={project.project_id} value={project.project_id}>{project.project_name}</option>
            ))}
          </select>
          <select
            className="field !py-2 text-[12.5px]"
            value={sort}
            onChange={(event) => setSort(event.target.value)}
            aria-label="Sort tasks"
          >
            <option value="deadline">Deadline</option>
            <option value="priority">Priority</option>
            <option value="status">Status</option>
            <option value="updated">Recently updated</option>
            <option value="newest">Newest</option>
            <option value="title">Title (A–Z)</option>
          </select>
        </div>
      </div>

      {error && <ErrorState error={error} onRetry={reload} />}

      <section className="card overflow-hidden">
        {loading && !data ? (
          <div className="space-y-2.5 p-4">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="skeleton h-12 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={ClipboardList}
              title={filtersActive ? 'No tasks match these filters' : 'No tasks yet'}
              description={
                filtersActive
                  ? 'Adjust the filters or clear them to see more tasks.'
                  : 'Create a task and assign it to a team member.'
              }
              action={!filtersActive && (
                <button type="button" className="btn-primary" onClick={() => setShowForm(true)}>
                  <Plus size={14} /> Create task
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
                  <th className="w-[15%]">Progress</th>
                  <th aria-label="Open" />
                </tr>
              </thead>
              <tbody>
                {items.map((task) => (
                  <tr
                    key={task.task_id}
                    className="cursor-pointer"
                    onClick={() => openTask(task.task_id)}
                    onMouseEnter={() => prefetchTaskDetails([task.task_id])}
                  >
                    <td>
                      <span className="block max-w-[300px] truncate font-semibold text-ink-800">{task.title}</span>
                      <span className="text-[10.5px] text-ink-400">
                        {task.project_name} · {task.comment_count} comments · {task.attachment_count} files
                      </span>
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
                    <td>
                      <div className="flex items-center gap-2">
                        <ProgressBar value={task.progress} height="h-1.5" tone={task.status === 'Completed' ? 'emerald' : 'brand'} />
                        <span className="w-8 shrink-0 text-right text-[11px] font-semibold text-ink-500">{task.progress}%</span>
                      </div>
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="text-ink-300 hover:text-brand-600"
                        onClick={(event) => { event.stopPropagation(); openTask(task.task_id) }}
                        aria-label={`Open ${task.title}`}
                      >
                        <ChevronRight size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data && data.total > 0 && (
          <Pagination page={data.page} perPage={data.per_page} total={data.total} onChange={setPage} />
        )}
      </section>

      <TaskDrawer
        taskId={activeTaskId}
        open={Boolean(activeTaskId)}
        onClose={closeTask}
        onChanged={reload}
      />

      <TaskFormModal
        open={showForm}
        task={editing}
        onClose={() => setShowForm(false)}
        onSaved={() => reload()}
      />
    </div>
  )
}
