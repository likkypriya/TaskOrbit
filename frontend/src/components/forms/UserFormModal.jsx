import { useEffect, useState } from 'react'

import { useToast } from '../../context/ToastContext'
import { ROLES, ROLE_META } from '../../lib/format'
import { api } from '../../services/api'
import { Spinner } from '../ui/Feedback'
import Field from '../ui/Field'
import Modal from '../ui/Modal'

const EMPTY = {
  name: '', email: '', role: 'team_member', job_title: '', phone: '',
  account_status: 'active', password: '',
}

export default function UserFormModal({ open, onClose, user, onSaved }) {
  const toast = useToast()
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const isEdit = Boolean(user?.user_id)

  useEffect(() => {
    if (!open) return
    setErrors({})
    setForm(user ? {
      name: user.name || '',
      email: user.email || '',
      role: user.role || 'team_member',
      job_title: user.job_title || '',
      phone: user.phone || '',
      account_status: user.account_status || 'active',
      password: '',
    } : EMPTY)
  }, [open, user])

  const submit = async (event) => {
    event.preventDefault()
    const next = {}
    if (!form.name.trim()) next.name = 'A name is required.'
    if (!form.email.trim()) next.email = 'An email address is required.'
    if (!isEdit && form.password.length < 8) next.password = 'Use at least 8 characters.'
    if (isEdit && form.password && form.password.length < 8) next.password = 'Use at least 8 characters.'
    setErrors(next)
    if (Object.keys(next).length) return

    setBusy(true)
    try {
      const payload = {
        name: form.name,
        email: form.email,
        role: form.role,
        job_title: form.job_title,
        phone: form.phone,
        account_status: form.account_status,
      }
      if (isEdit) {
        await api.put(`/users/${user.user_id}`, payload)
        if (form.password) {
          await api.put(`/users/${user.user_id}/password`, { password: form.password })
        }
        toast.success('User updated.')
      } else {
        await api.post('/users', { ...payload, password: form.password })
        toast.success('User created.')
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
      title={isEdit ? 'Edit user' : 'Add a user'}
      description={isEdit ? 'Update details, role and access.' : 'Create an account and choose its role.'}
      size="lg"
      footer={(
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" form="user-form" className="btn-primary" disabled={busy}>
            {busy && <Spinner size={14} />}
            {isEdit ? 'Save changes' : 'Create user'}
          </button>
        </>
      )}
    >
      <form id="user-form" onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" error={errors.name} required>
            <input className="field" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
          </Field>
          <Field label="Email address" error={errors.email} required>
            <input type="email" className="field" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required />
          </Field>
          <Field label="Role" error={errors.role} required>
            <select className="field" value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}>
              {ROLES.map((role) => <option key={role} value={role}>{ROLE_META[role].label}</option>)}
            </select>
          </Field>
          <Field label="Account status" error={errors.account_status}>
            <select className="field" value={form.account_status} onChange={(event) => setForm({ ...form, account_status: event.target.value })}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </Field>
          <Field label="Job title" error={errors.job_title}>
            <input className="field" value={form.job_title} onChange={(event) => setForm({ ...form, job_title: event.target.value })} placeholder="e.g. QA Engineer" />
          </Field>
          <Field label="Phone" error={errors.phone}>
            <input className="field" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="Optional" />
          </Field>
        </div>

        <Field
          label={isEdit ? 'Reset password' : 'Password'}
          error={errors.password}
          required={!isEdit}
          hint={isEdit ? 'Leave blank to keep the current password.' : 'At least 8 characters. Share it with the user securely.'}
        >
          <input
            type="password"
            className="field"
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
            autoComplete="new-password"
            placeholder={isEdit ? '••••••••' : 'Set an initial password'}
            required={!isEdit}
          />
        </Field>
      </form>
    </Modal>
  )
}
