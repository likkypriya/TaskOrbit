import { useEffect, useMemo, useState } from 'react'

import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { PROJECT_STATUSES, PROJECT_STATUS_META, ROLE_META, todayISO } from '../../lib/format'
import { api } from '../../services/api'
import { Spinner } from '../ui/Feedback'
import Field from '../ui/Field'
import Modal from '../ui/Modal'

const EMPTY = {
  project_name: '', description: '', manager_id: '', start_date: '', deadline: '',
  status: 'planning', team_ids: [],
}

export default function ProjectFormModal({ open, onClose, project, onSaved }) {
  const { user } = useAuth()
  const toast = useToast()
  const [form, setForm] = useState(EMPTY)
  const [teams, setTeams] = useState([])
  const [managers, setManagers] = useState([])
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  const isEdit = Boolean(project?.project_id)
  // Admins and managers can put any lead or manager in charge of a project.
  const canAssignManager = user?.role === 'admin' || user?.role === 'manager'

  useEffect(() => {
    if (!open) return
    setErrors({})
    if (project) {
      setForm({
        project_name: project.project_name || '',
        description: project.description || '',
        manager_id: project.manager_id || '',
        start_date: project.start_date || '',
        deadline: project.deadline || '',
        status: project.status || 'planning',
        team_ids: project.team_ids
          ? String(project.team_ids).split(',').filter(Boolean).map(Number)
          : (project.teams || []).map((team) => team.team_id),
      })
    } else {
      setForm({ ...EMPTY, manager_id: canAssignManager ? '' : user?.user_id })
    }
  }, [open, project, canAssignManager, user?.user_id])

  useEffect(() => {
    if (!open) return
    api.get('/teams').then((res) => setTeams(res.data || [])).catch(() => setTeams([]))
    if (canAssignManager) {
      api.get('/users/options')
        .then((res) => setManagers((res.data || []).filter((row) => row.role !== 'team_member')))
        .catch(() => setManagers([]))
    }
  }, [open, canAssignManager])

  const toggleTeam = (teamId) => {
    setForm((current) => ({
      ...current,
      team_ids: current.team_ids.includes(teamId)
        ? current.team_ids.filter((id) => id !== teamId)
        : [...current.team_ids, teamId],
    }))
  }

  const validate = () => {
    const next = {}
    if (!form.project_name.trim()) next.project_name = 'A project name is required.'
    if (form.start_date && form.deadline && form.deadline < form.start_date) {
      next.deadline = 'Deadline cannot be before the start date.'
    }
    if (canAssignManager && !isEdit && !form.manager_id) next.manager_id = 'Assign a project manager.'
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
        manager_id: canAssignManager
          ? form.manager_id
          : user?.role === 'project_lead' ? user?.user_id : null,
        start_date: form.start_date || null,
        deadline: form.deadline || null,
      }
      const response = isEdit
        ? await api.put(`/projects/${project.project_id}`, payload)
        : await api.post('/projects', payload)
      toast.success(response.message || 'Project saved.')
      onSaved?.(response.data)
      onClose?.()
    } catch (error) {
      setErrors(error.details || {})
      toast.error(error.message)
    } finally {
      setBusy(false)
    }
  }

  const teamOptions = useMemo(
    () => teams.filter((team) => team.team_id),
    [teams],
  )

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit project' : 'Create a project'}
      description={isEdit ? 'Update the plan, ownership and participating teams.' : 'Set the scope, dates and teams for the new project.'}
      size="lg"
      footer={(
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="project-form" className="btn-primary" disabled={busy}>
            {busy && <Spinner size={14} />}
            {isEdit ? 'Save changes' : 'Create project'}
          </button>
        </>
      )}
    >
      <form id="project-form" onSubmit={submit} className="space-y-4">
        <Field label="Project name" error={errors.project_name} required>
          <input
            className="field"
            value={form.project_name}
            onChange={(event) => setForm({ ...form, project_name: event.target.value })}
            placeholder="e.g. College Event Website"
            maxLength={160}
            required
          />
        </Field>

        <Field label="Description" error={errors.description}>
          <textarea
            className="field min-h-[92px] resize-y"
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
            placeholder="What is this project delivering?"
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          {canAssignManager && (
            <Field label="Project manager" error={errors.manager_id} required>
              <select
                className="field"
                value={form.manager_id}
                onChange={(event) => setForm({ ...form, manager_id: event.target.value })}
              >
                <option value="">Select a manager</option>
                {managers.map((manager) => (
                  <option key={manager.user_id} value={manager.user_id}>
                    {manager.name} · {ROLE_META[manager.role]?.label || manager.role}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Status" error={errors.status}>
            <select
              className="field"
              value={form.status}
              onChange={(event) => setForm({ ...form, status: event.target.value })}
            >
              {PROJECT_STATUSES.map((status) => (
                <option key={status} value={status}>{PROJECT_STATUS_META[status].label}</option>
              ))}
            </select>
          </Field>
          <Field label="Start date" error={errors.start_date}>
            <input
              type="date"
              className="field"
              value={form.start_date || ''}
              max={form.deadline || undefined}
              onChange={(event) => setForm({ ...form, start_date: event.target.value })}
            />
          </Field>
          <Field label="Deadline" error={errors.deadline} hint={`Today is ${todayISO()}`}>
            <input
              type="date"
              className="field"
              value={form.deadline || ''}
              min={form.start_date || undefined}
              onChange={(event) => setForm({ ...form, deadline: event.target.value })}
            />
          </Field>
        </div>

        <Field label="Assigned teams" hint="Tasks can be assigned to members of these teams.">
          {teamOptions.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line bg-mist px-3 py-3 text-[12px] text-ink-400">
              No teams available yet. An administrator can create teams first.
            </p>
          ) : (
            <div className="grid max-h-44 gap-1.5 overflow-y-auto rounded-xl border border-line p-2 sm:grid-cols-2">
              {teamOptions.map((team) => (
                <label
                  key={team.team_id}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] transition-colors ${
                    form.team_ids.includes(team.team_id)
                      ? 'bg-brand-50 text-brand-800'
                      : 'text-ink-600 hover:bg-lav-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="h-3.5 w-3.5 accent-brand-600"
                    checked={form.team_ids.includes(team.team_id)}
                    onChange={() => toggleTeam(team.team_id)}
                  />
                  <span className="truncate">{team.team_name}</span>
                  <span className="ml-auto text-[10.5px] text-ink-400">{team.member_count ?? team.members?.length ?? 0}</span>
                </label>
              ))}
            </div>
          )}
        </Field>
      </form>
    </Modal>
  )
}
