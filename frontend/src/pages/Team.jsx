import { useEffect, useState } from 'react'
import { Crown, Pencil, Plus, Trash2, UserPlus, Users } from 'lucide-react'

import { projectVisual } from '../lib/projectVisual'

import TeamFormModal from '../components/forms/TeamFormModal'
import Avatar from '../components/ui/Avatar'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import EmptyState from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/Feedback'
import Modal from '../components/ui/Modal'
import PageHeader from '../components/ui/PageHeader'
import ProgressBar from '../components/ui/ProgressBar'
import SearchInput from '../components/ui/SearchInput'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useDebounced, useResource } from '../hooks/useApi'
import { formatNumber, percent } from '../lib/format'
import { api } from '../services/api'
import { prefetchTeam } from '../services/prefetch'

export default function Team() {
  const { user } = useAuth()
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [details, setDetails] = useState(null)
  const [detailData, setDetailData] = useState(null)
  const [busy, setBusy] = useState(false)

  const debounced = useDebounced(search, 250)
  const { data, loading, error, reload } = useResource(
    () => api.get('/teams', { search: debounced }),
    [debounced],
  )
  const { data: performance } = useResource(() => api.get('/reports/team-productivity'), [])
  const teams = data || []
  const isAdmin = ['admin', 'manager'].includes(user?.role)

  // The members modal is one request; load the visible teams ahead of a click.
  useEffect(() => {
    const visible = data || []
    visible.slice(0, 4).forEach((team) => prefetchTeam(team.team_id))
  }, [data])

  const perfById = Object.fromEntries(
    (performance?.items || []).map((row) => [row.team_id, row]),
  )

  const openDetails = async (team) => {
    setDetails(team)
    setDetailData(null)
    try {
      const response = await api.get(`/teams/${team.team_id}`)
      setDetailData(response.data)
    } catch (err) {
      toast.error(err.message)
    }
  }

  const handleDelete = async () => {
    if (!deleting) return
    setBusy(true)
    try {
      const response = await api.delete(`/teams/${deleting.team_id}`)
      toast.success(response.message || 'Team deleted.')
      setDeleting(null)
      reload()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fade-in">
      <PageHeader
        icon={Users}
        title="My Team"
        subtitle={isAdmin ? 'Create teams and keep membership up to date.' : 'The teams you belong to and how they are performing.'}
        actions={isAdmin && (
          <button type="button" className="btn-primary" onClick={() => { setEditing(null); setShowForm(true) }}>
            <Plus size={15} /> New team
          </button>
        )}
      />

      <div className="card mb-4 flex items-center gap-2 p-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Search teams…" className="flex-1" />
        <span className="hidden shrink-0 rounded-lg bg-lav-50 px-2.5 py-2 text-[11.5px] font-semibold text-brand-700 sm:block">
          {teams.length} {teams.length === 1 ? 'team' : 'teams'}
        </span>
      </div>

      {error && <ErrorState error={error} onRetry={reload} />}

      {loading && !data && (
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="card h-[220px] p-5">
              <div className="skeleton h-5 w-40" />
              <div className="skeleton mt-3 h-3 w-full" />
              <div className="skeleton mt-6 h-2 w-full" />
              <div className="skeleton mt-6 h-8 w-2/3" />
            </div>
          ))}
        </div>
      )}

      {!loading && teams.length === 0 && (
        <EmptyState
          icon={Users}
          title={search ? 'No teams match your search' : 'No teams yet'}
          description={isAdmin ? 'Create a team to group members and attach them to projects.' : 'You are not part of any team yet.'}
          action={isAdmin && !search && (
            <button type="button" className="btn-primary" onClick={() => setShowForm(true)}>
              <Plus size={14} /> Create team
            </button>
          )}
        />
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {teams.map((team) => {
          const perf = perfById[team.team_id] || {}
          const members = team.members || []
          return (
            <article key={team.team_id} className="card card-hover flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-violet-500 text-white shadow-md shadow-brand-500/25">
                    <Users size={19} />
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate text-[15px] font-bold text-ink-900">{team.team_name}</h2>
                    <p className="truncate text-[11px] text-ink-400">
                      {team.lead_name ? (
                        <span className="inline-flex items-center gap-1">
                          <Crown size={11} className="text-amber-500" /> Led by {team.lead_name}
                        </span>
                      ) : 'No lead assigned'}
                    </p>
                  </div>
                </div>
                {isAdmin && (
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      className="grid h-7 w-7 place-items-center rounded-lg text-ink-300 hover:bg-lav-100 hover:text-brand-700"
                      onClick={() => { setEditing(team); setShowForm(true) }}
                      aria-label={`Edit ${team.team_name}`}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className="grid h-7 w-7 place-items-center rounded-lg text-ink-300 hover:bg-rose-50 hover:text-rose-600"
                      onClick={() => setDeleting(team)}
                      aria-label={`Delete ${team.team_name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </div>

              <p className="mt-3 line-clamp-2 min-h-[32px] text-[12px] leading-relaxed text-ink-400">
                {team.description || 'No description provided.'}
              </p>

              <div className="mt-3.5 grid grid-cols-3 gap-2 rounded-xl bg-mist px-3 py-2.5 text-center">
                <div>
                  <p className="text-[15px] font-extrabold text-ink-900">{team.member_count ?? members.length}</p>
                  <p className="text-[9.5px] uppercase tracking-[0.06em] text-ink-400">Members</p>
                </div>
                <div className="border-x border-line">
                  <p className="text-[15px] font-extrabold text-ink-900">{team.project_count ?? 0}</p>
                  <p className="text-[9.5px] uppercase tracking-[0.06em] text-ink-400">Projects</p>
                </div>
                <div>
                  <p className="text-[15px] font-extrabold text-brand-700">{percent(perf.completion_rate)}</p>
                  <p className="text-[9.5px] uppercase tracking-[0.06em] text-ink-400">Completion</p>
                </div>
              </div>

              <div className="mt-3">
                <ProgressBar
                  value={perf.completion_rate}
                  label={`${formatNumber(perf.completed_tasks || 0)} of ${formatNumber(perf.total_tasks || 0)} tasks delivered`}
                  tone={Number(perf.overdue_tasks) > 0 ? 'amber' : 'brand'}
                />
              </div>

              <div className="mt-4 flex items-center justify-between gap-3">
                <div className="flex items-center">
                  {members.slice(0, 5).map((member, index) => (
                    <Avatar
                      key={member.user_id}
                      name={member.name}
                      size="sm"
                      ring
                      className={index > 0 ? '-ml-2' : ''}
                    />
                  ))}
                  {members.length > 5 && (
                    <span className="-ml-2 grid h-8 w-8 place-items-center rounded-full bg-lav-100 text-[10px] font-bold text-brand-700 ring-2 ring-white">
                      +{members.length - 5}
                    </span>
                  )}
                  {members.length === 0 && (
                    <span className="text-[11.5px] text-ink-400">No members yet</span>
                  )}
                </div>
                <button
                  type="button"
                  className="btn-ghost !py-1.5"
                  onClick={() => openDetails(team)}
                  onMouseEnter={() => prefetchTeam(team.team_id)}
                  onFocus={() => prefetchTeam(team.team_id)}
                >
                  <UserPlus size={13} /> View members
                </button>
              </div>
            </article>
          )
        })}
      </div>

      <TeamFormModal
        open={showForm}
        team={editing}
        onClose={() => setShowForm(false)}
        onSaved={reload}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        busy={busy}
        title="Delete team?"
        message={`“${deleting?.team_name}” will be removed from every project. Members are not deleted.`}
        confirmLabel="Delete team"
      />

      <Modal
        open={Boolean(details)}
        onClose={() => { setDetails(null); setDetailData(null) }}
        title={details?.team_name}
        description={details?.description || 'Team members and workload'}
        size="lg"
      >
        {!detailData ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="skeleton h-12 w-full" />
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.08em] text-ink-400">Members</h3>
              <ul className="divide-y divide-line/70 overflow-hidden rounded-xl border border-line">
                {(detailData.members || []).map((member) => (
                  <li key={member.user_id} className="flex items-center gap-3 px-3.5 py-2.5">
                    <Avatar name={member.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-semibold text-ink-800">{member.name}</p>
                      <p className="truncate text-[10.5px] text-ink-400">{member.job_title || member.email}</p>
                    </div>
                    {member.user_id === detailData.lead_id && (
                      <span className="chip bg-amber-50 text-amber-700 ring-1 ring-amber-200">
                        <Crown size={10} /> Lead
                      </span>
                    )}
                    <span className={`chip ${member.account_status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                      {member.account_status}
                    </span>
                  </li>
                ))}
                {(detailData.members || []).length === 0 && (
                  <li className="px-3.5 py-4 text-center text-[12px] text-ink-400">No members in this team.</li>
                )}
              </ul>
            </div>

            <div>
              <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.08em] text-ink-400">Member performance</h3>
              <ul className="space-y-2.5">
                {(detailData.member_stats || []).map((stat) => {
                  const total = Number(stat.total_tasks || 0)
                  const done = Number(stat.completed_tasks || 0)
                  return (
                    <li key={stat.user_id}>
                      <div className="mb-1 flex items-center justify-between text-[11.5px]">
                        <span className="text-ink-600">{stat.name}</span>
                        <span className="font-semibold text-ink-500">
                          {done}/{total} done
                          {Number(stat.overdue_tasks) > 0 && (
                            <span className="ml-1.5 text-rose-600">· {stat.overdue_tasks} overdue</span>
                          )}
                        </span>
                      </div>
                      <ProgressBar value={total ? (done / total) * 100 : 0} height="h-1.5" />
                    </li>
                  )
                })}
              </ul>
            </div>

            <div>
              <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.08em] text-ink-400">Projects</h3>
              {(detailData.projects || []).length === 0 ? (
                <p className="text-[12px] text-ink-400">This team is not attached to any project yet.</p>
              ) : (
                <ul className="flex flex-wrap gap-1.5">
                  {detailData.projects.map((project) => {
                    const visual = projectVisual(project)
                    return (
                      <li key={project.project_id} className="chip bg-lav-50 text-brand-700">
                        <visual.Icon size={11} /> {project.project_name}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
