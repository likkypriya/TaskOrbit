import { useState } from 'react'
import {
  KeyRound, Pencil, Power, Trash2, UserPlus, UserRound, UsersRound,
} from 'lucide-react'

import UserFormModal from '../components/forms/UserFormModal'
import Avatar from '../components/ui/Avatar'
import { RoleBadge } from '../components/ui/Badge'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import EmptyState from '../components/ui/EmptyState'
import { ErrorState, Spinner } from '../components/ui/Feedback'
import Field from '../components/ui/Field'
import Modal from '../components/ui/Modal'
import PageHeader from '../components/ui/PageHeader'
import Pagination from '../components/ui/Pagination'
import SearchInput from '../components/ui/SearchInput'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useDebounced, useResource } from '../hooks/useApi'
import { formatDate, formatNumber, ROLES, ROLE_META } from '../lib/format'
import { api } from '../services/api'

export default function Users() {
  const { user: currentUser } = useAuth()
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const [sort, setSort] = useState('newest')
  const [page, setPage] = useState(1)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [resetting, setResetting] = useState(null)
  const [newPassword, setNewPassword] = useState('')
  const [busy, setBusy] = useState(false)

  const debounced = useDebounced(search, 300)
  const { data, loading, error, reload } = useResource(
    () => api.get('/users', { search: debounced, role, status, sort, page, per_page: 10 }),
    [debounced, role, status, sort, page],
  )

  const items = data?.items || []
  const summary = data?.summary || {}

  const toggleStatus = async (user) => {
    try {
      const response = await api.patch(`/users/${user.user_id}/status`)
      toast.success(response.message)
      reload()
    } catch (err) {
      toast.error(err.message)
    }
  }

  const confirmDelete = async () => {
    if (!deleting) return
    setBusy(true)
    try {
      const response = await api.delete(`/users/${deleting.user_id}`)
      toast.success(response.message || 'User deleted.')
      setDeleting(null)
      reload()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  const submitReset = async (event) => {
    event.preventDefault()
    if (newPassword.length < 8) {
      toast.error('Password must be at least 8 characters.')
      return
    }
    setBusy(true)
    try {
      await api.put(`/users/${resetting.user_id}/password`, { password: newPassword })
      toast.success(`Password reset for ${resetting.name}.`)
      setResetting(null)
      setNewPassword('')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fade-in">
      <PageHeader
        icon={UsersRound}
        title="User management"
        subtitle="Create accounts, assign roles and control access."
        actions={(
          <button type="button" className="btn-primary" onClick={() => { setEditing(null); setShowForm(true) }}>
            <UserPlus size={15} /> Add user
          </button>
        )}
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {[
          { label: 'Total users', value: summary.total_users, icon: UsersRound, tone: 'text-ink-900' },
          { label: 'Managers', value: summary.oversight_managers, icon: UserRound, tone: 'text-violet-600' },
          { label: 'Team leads', value: summary.managers, icon: UserRound, tone: 'text-brand-700' },
          { label: 'Team members', value: summary.members, icon: UsersRound, tone: 'text-violet-600' },
          { label: 'Active', value: summary.active_users, icon: UsersRound, tone: 'text-emerald-600' },
          { label: 'Inactive', value: summary.inactive_users, icon: UsersRound, tone: 'text-rose-600' },
        ].map((card) => (
          <div key={card.label} className="card flex items-center gap-3 px-4 py-3">
            <card.icon size={16} className="text-ink-300" />
            <div>
              <p className={`text-[18px] font-extrabold leading-none ${card.tone}`}>{formatNumber(card.value)}</p>
              <p className="mt-1 text-[10px] uppercase tracking-[0.07em] text-ink-400">{card.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="card mb-4 space-y-2 p-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <SearchInput
            value={search}
            onChange={(value) => { setSearch(value); setPage(1) }}
            placeholder="Search by name, email or job title…"
            className="flex-1"
          />
          <div className="grid grid-cols-3 gap-2 sm:flex">
            <select className="field !py-2 text-[12.5px]" value={role} onChange={(event) => { setRole(event.target.value); setPage(1) }} aria-label="Filter by role">
              <option value="">All roles</option>
              {ROLES.map((option) => <option key={option} value={option}>{ROLE_META[option].label}</option>)}
            </select>
            <select className="field !py-2 text-[12.5px]" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }} aria-label="Filter by status">
              <option value="">Any status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            <select className="field !py-2 text-[12.5px]" value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort users">
              <option value="newest">Newest</option>
              <option value="name">Name</option>
              <option value="role">Role</option>
              <option value="oldest">Oldest</option>
            </select>
          </div>
        </div>
      </div>

      {error && <ErrorState error={error} onRetry={reload} />}

      <section className="card overflow-hidden">
        {loading && !data ? (
          <div className="space-y-2.5 p-4">
            {Array.from({ length: 6 }).map((_, index) => <div key={index} className="skeleton h-12 w-full" />)}
          </div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={UserRound} title="No users found" description="Adjust the filters or add a new user." />
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>User</th><th>Role</th><th>Teams</th><th>Tasks</th><th>Status</th><th>Joined</th><th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.user_id}>
                    <td>
                      <span className="flex items-center gap-2.5">
                        <Avatar name={row.name} size="sm" />
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-ink-800">{row.name}</span>
                          <span className="block truncate text-[10.5px] text-ink-400">{row.email}</span>
                        </span>
                      </span>
                    </td>
                    <td><RoleBadge role={row.role} /></td>
                    <td className="max-w-[160px] truncate text-[11.5px] text-ink-500">{row.team_names || '—'}</td>
                    <td className="text-[12px]">
                      <span className="font-semibold text-ink-700">{row.task_count}</span>
                      <span className="text-ink-400"> / {row.completed_tasks} done</span>
                    </td>
                    <td>
                      <span className={`chip ${row.account_status === 'active' ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'}`}>
                        {row.account_status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap text-[11.5px] text-ink-400">{formatDate(row.created_at)}</td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          className="icon-btn !h-7 !w-7"
                          onClick={() => { setEditing(row); setShowForm(true) }}
                          title="Edit user"
                          aria-label={`Edit ${row.name}`}
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn !h-7 !w-7"
                          onClick={() => { setResetting(row); setNewPassword('') }}
                          title="Reset password"
                          aria-label={`Reset password for ${row.name}`}
                        >
                          <KeyRound size={13} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn !h-7 !w-7"
                          onClick={() => toggleStatus(row)}
                          disabled={row.user_id === currentUser?.user_id}
                          title={row.account_status === 'active' ? 'Deactivate' : 'Activate'}
                          aria-label={`${row.account_status === 'active' ? 'Deactivate' : 'Activate'} ${row.name}`}
                        >
                          <Power size={13} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn !h-7 !w-7 hover:!border-rose-200 hover:!bg-rose-50 hover:!text-rose-600"
                          onClick={() => setDeleting(row)}
                          disabled={row.user_id === currentUser?.user_id}
                          title="Delete user"
                          aria-label={`Delete ${row.name}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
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

      <UserFormModal
        open={showForm}
        user={editing}
        onClose={() => setShowForm(false)}
        onSaved={reload}
      />

      <Modal
        open={Boolean(resetting)}
        onClose={() => setResetting(null)}
        title="Reset password"
        description={resetting ? `Set a new password for ${resetting.name}.` : ''}
        size="sm"
        footer={(
          <>
            <button type="button" className="btn-ghost" onClick={() => setResetting(null)} disabled={busy}>Cancel</button>
            <button type="submit" form="reset-form" className="btn-primary" disabled={busy}>
              {busy && <Spinner size={14} />} Reset password
            </button>
          </>
        )}
      >
        <form id="reset-form" onSubmit={submitReset}>
          <Field label="New password" hint="At least 8 characters." required>
            <input
              type="password"
              className="field"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              autoComplete="new-password"
              required
            />
          </Field>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        busy={busy}
        title="Delete user?"
        message={`${deleting?.name} will be removed. If they own tasks or projects, the account is deactivated instead so history is preserved.`}
        confirmLabel="Delete user"
      />
    </div>
  )
}
