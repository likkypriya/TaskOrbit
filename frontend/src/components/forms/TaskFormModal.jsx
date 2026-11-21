import { useEffect, useState } from 'react'

import { useToast } from '../../context/ToastContext'
import { PRIORITIES, STATUSES } from '../../lib/format'
import { api } from '../../services/api'
import { Spinner } from '../ui/Feedback'
import Field from '../ui/Field'
import Modal from '../ui/Modal'

const EMPTY = {
  project_id: '', title: '', description: '', priority: 'Medium', status: 'To Do',
  start_date: '', deadline: '', assigned_to: '',
}

export default function TaskFormModal({ open, onClose, task, defaultProjectId, onSaved }) {
  const toast = useToast()
  const [form, setForm] = useState(EMPTY)
  const [projects, setProjects] = useState([])
  const [members, setMembers] = useState([])
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  const isEdit = Boolean(task?.task_id)

  useEffect(() => {
    if (!open) return
    setErrors({})
    if (task) {
      setForm({
        project_id: task.project_id || '',
        title: task.title || '',
        description: task.description || '',
        priority: task.priority || 'Medium',
        status: task.status || 'To Do',
        start_date: task.start_date || '',
        deadline: task.deadline || '',
        assigned_to: task.assigned_to || '',
      })
    } else {
      setForm({ ...EMPTY, project_id: defaultProjectId || '' })
    }
    api.get('/projects', { per_page: 200 })
      .then((res) => setProjects(res.data?.items || []))
      .catch(() => setProjects([]))
  }, [open, task, defaultProjectId])

  useEffect(() => {
    if (!open || !form.project_id) {
      setMembers([])
      return
    }
    api.get(`/projects/${form.project_id}/members`)
      .then((res) => setMembers(res.data || []))
      .catch(() => setMembers([]))
  }, [open, form.project_id])

  const validate = () => {
    const next = {}
    if (!form.project_id) next.project_id = 'Choose the project this task belongs to.'
    if (!form.title.trim()) next.title = 'A task title is required.'
    if (form.start_date && form.deadline && form.deadline < form.start_date) {
      next.deadline = 'Deadline cannot be before the start date.'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!validate()) return
    setBusy(true)
    try {
      const payload = {
        ...form,
        project_id: Number(form.project_id),
        assigned_to: form.assigned_to ? Number(form.assigned_to) : null,
        start_date: form.start_date || null,
        deadline: form.deadline || null,
      }
      const response = isEdit
        ? await api.put(`/tasks/${task.task_id}`, payload)
        : await api.post('/tasks', payload)
      toast.success(response.message || 'Task saved.')
      onSaved?.(response.data)
      onClose?.()
    } catch (error) {
      setErrors(error.details || {})
      toast.error(error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit task' : 'Create a task'}
      description={isEdit ? 'Update scope, ownership and timing.' : 'Add work to a project and assign an owner.'}
      size="lg"
      footer={(
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" form="task-form" className="btn-primary" disabled={busy}>
            {busy && <Spinner size={14} />}
            {isEdit ? 'Save changes' : 'Create task'}
          </button>
        </>
      )}
    >
      <form id="task-form" onSubmit={submit} className="space-y-4">
        <Field label="Task title" error={errors.title} required>
          <input
            className="field"
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
            placeholder="e.g. Build responsive shell and sidebar"
            maxLength={200}
            required
          />
        </Field>

        <Field label="Description" error={errors.description}>
          <textarea
            className="field min-h-[96px] resize-y"
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
            placeholder="Context, acceptance criteria, links…"
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Project" error={errors.project_id} required>
            <select
              className="field"
              value={form.project_id}
              onChange={(event) => setForm({ ...form, project_id: event.target.value, assigned_to: '' })}
              disabled={isEdit}
              required
            >
              <option value="">Select a project</option>
              {projects.map((project) => (
                <option key={project.project_id} value={project.project_id}>
                  {project.project_name}
                </option>
              ))}
            </select>
          </Field>

          <Field
            label="Assign to"
            error={errors.assigned_to}
            hint={form.project_id ? undefined : 'Choose a project first'}
          >
            <select
              className="field"
              value={form.assigned_to}
              onChange={(event) => setForm({ ...form, assigned_to: event.target.value })}
              disabled={!form.project_id}
            >
              <option value="">Unassigned</option>
              {members.map((member) => (
                <option key={member.user_id} value={member.user_id}>
                  {member.name} · {member.job_title || member.role}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Priority" error={errors.priority}>
            <select
              className="field"
              value={form.priority}
              onChange={(event) => setForm({ ...form, priority: event.target.value })}
            >
              {PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>{priority}</option>
              ))}
            </select>
          </Field>

          <Field label="Status" error={errors.status}>
            <select
              className="field"
              value={form.status}
              onChange={(event) => setForm({ ...form, status: event.target.value })}
            >
              {STATUSES.map((status) => (
                <option key={status} value={status}>{status}</option>
              ))}
            </select>
          </Field>

          <Field label="Start date" error={errors.start_date}>
            <input
              type="date"
              className="field"
              value={form.start_date || ''}
              onChange={(event) => setForm({ ...form, start_date: event.target.value })}
            />
          </Field>

          <Field label="Deadline" error={errors.deadline}>
            <input
              type="date"
              className="field"
              value={form.deadline || ''}
              min={form.start_date || undefined}
              onChange={(event) => setForm({ ...form, deadline: event.target.value })}
            />
          </Field>
        </div>
      </form>
    </Modal>
  )
}
