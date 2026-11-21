import { useEffect, useState } from 'react'

import { useToast } from '../../context/ToastContext'
import { api } from '../../services/api'
import { Spinner } from '../ui/Feedback'
import Field from '../ui/Field'
import Modal from '../ui/Modal'

export default function TeamFormModal({ open, onClose, team, onSaved }) {
  const toast = useToast()
  const [form, setForm] = useState({ team_name: '', description: '', lead_id: '', member_ids: [] })
  const [users, setUsers] = useState([])
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  const isEdit = Boolean(team?.team_id)

  useEffect(() => {
    if (!open) return
    setErrors({})
    setForm({
      team_name: team?.team_name || '',
      description: team?.description || '',
      lead_id: team?.lead_id || '',
      member_ids: (team?.members || []).map((member) => member.user_id),
    })
    api.get('/users/options')
      .then((res) => setUsers(res.data || []))
      .catch(() => setUsers([]))
  }, [open, team])

  const toggleMember = (userId) => {
    setForm((current) => ({
      ...current,
      member_ids: current.member_ids.includes(userId)
        ? current.member_ids.filter((id) => id !== userId)
        : [...current.member_ids, userId],
    }))
  }

  const submit = async (event) => {
    event.preventDefault()
    const next = {}
    if (!form.team_name.trim()) next.team_name = 'A team name is required.'
    setErrors(next)
    if (Object.keys(next).length) return

    setBusy(true)
    try {
      if (isEdit) {
        await api.put(`/teams/${team.team_id}`, {
          team_name: form.team_name,
          description: form.description,
          lead_id: form.lead_id || null,
        })
        const existing = (team.members || []).map((member) => member.user_id)
        const toAdd = form.member_ids.filter((id) => !existing.includes(id))
        const toRemove = existing.filter((id) => !form.member_ids.includes(id))
        if (toAdd.length) await api.post(`/teams/${team.team_id}/members`, { user_ids: toAdd })
        await Promise.all(
          toRemove.map((id) => api.delete(`/teams/${team.team_id}/members/${id}`)),
        )
        toast.success('Team updated.')
      } else {
        await api.post('/teams', form)
        toast.success('Team created.')
      }
      onSaved?.()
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
      title={isEdit ? 'Edit team' : 'Create a team'}
      description="Teams group people so projects can pull in the right members."
      size="lg"
      footer={(
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" form="team-form" className="btn-primary" disabled={busy}>
            {busy && <Spinner size={14} />}
            {isEdit ? 'Save changes' : 'Create team'}
          </button>
        </>
      )}
    >
      <form id="team-form" onSubmit={submit} className="space-y-4">
        <Field label="Team name" error={errors.team_name} required>
          <input
            className="field"
            value={form.team_name}
            onChange={(event) => setForm({ ...form, team_name: event.target.value })}
            placeholder="e.g. Frontend Engineering"
            maxLength={120}
            required
          />
        </Field>

        <Field label="Description" error={errors.description}>
          <textarea
            className="field min-h-[80px] resize-y"
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
            placeholder="What does this team own?"
          />
        </Field>

        <Field label="Team lead" error={errors.lead_id} hint="Team leads can be any active user.">
          <select
            className="field"
            value={form.lead_id}
            onChange={(event) => setForm({ ...form, lead_id: event.target.value })}
          >
            <option value="">No lead assigned</option>
            {users.map((user) => (
              <option key={user.user_id} value={user.user_id}>{user.name} · {user.job_title || user.role}</option>
            ))}
          </select>
        </Field>

        <Field label={`Members (${form.member_ids.length} selected)`} error={errors.member_ids}>
          <div className="grid max-h-52 gap-1 overflow-y-auto rounded-xl border border-line p-2 sm:grid-cols-2">
            {users.map((user) => (
              <label
                key={user.user_id}
                className={`flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] transition-colors ${
                  form.member_ids.includes(user.user_id)
                    ? 'bg-brand-50 text-brand-800'
                    : 'text-ink-600 hover:bg-lav-50'
                }`}
              >
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 accent-brand-600"
                  checked={form.member_ids.includes(user.user_id)}
                  onChange={() => toggleMember(user.user_id)}
                />
                <span className="truncate">{user.name}</span>
                <span className="ml-auto shrink-0 text-[10px] text-ink-400">{user.role === 'admin' ? 'Admin' : user.role === 'project_lead' ? 'Project lead' : 'Team Member'}</span>
              </label>
            ))}
            {users.length === 0 && (
              <p className="col-span-2 px-2 py-3 text-[12px] text-ink-400">No users available.</p>
            )}
          </div>
        </Field>
      </form>
    </Modal>
  )
}
