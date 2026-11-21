import { useState } from 'react'
import { Activity, Search } from 'lucide-react'

import Avatar from '../components/ui/Avatar'
import EmptyState from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/Feedback'
import PageHeader from '../components/ui/PageHeader'
import Pagination from '../components/ui/Pagination'
import { RoleBadge } from '../components/ui/Badge'
import SearchInput from '../components/ui/SearchInput'
import { useDebounced, useResource } from '../hooks/useApi'
import { formatDateTime, relativeTime } from '../lib/format'
import { api } from '../services/api'

const ENTITY_LABELS = {
  task: 'Task', project: 'Project', user: 'User', team: 'Team',
  comment: 'Comment', attachment: 'Attachment', auth: 'Session',
}

export default function ActivityLog() {
  const [search, setSearch] = useState('')
  const [entityType, setEntityType] = useState('')
  const [page, setPage] = useState(1)

  const debounced = useDebounced(search, 300)
  const { data, loading, error, reload } = useResource(
    () => api.get('/activity', { search: debounced, entity_type: entityType, page, per_page: 20 }),
    [debounced, entityType, page],
  )

  const items = data?.items || []
  const entityTypes = data?.entity_types || []

  return (
    <div className="fade-in">
      <PageHeader
        icon={Activity}
        title="Activity log"
        subtitle="A complete audit trail of actions taken across the workspace."
      />

      <div className="card mb-4 flex flex-col gap-2 p-3 sm:flex-row">
        <SearchInput
          value={search}
          onChange={(value) => { setSearch(value); setPage(1) }}
          placeholder="Search actions or user names…"
          className="flex-1"
        />
        <select
          className="field !w-auto !py-2 text-[12.5px]"
          value={entityType}
          onChange={(event) => { setEntityType(event.target.value); setPage(1) }}
          aria-label="Filter by entity"
        >
          <option value="">All entities</option>
          {entityTypes.map((type) => (
            <option key={type} value={type}>{ENTITY_LABELS[type] || type}</option>
          ))}
        </select>
      </div>

      {error && <ErrorState error={error} onRetry={reload} />}

      <section className="card overflow-hidden">
        {loading && !data ? (
          <div className="space-y-2.5 p-4">
            {Array.from({ length: 8 }).map((_, index) => <div key={index} className="skeleton h-11 w-full" />)}
          </div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={Activity} title="No activity found" description="Try a different search or entity filter." />
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>User</th><th>Action</th><th>Entity</th><th>IP address</th><th>When</th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.activity_id}>
                    <td>
                      <span className="flex items-center gap-2.5">
                        <Avatar name={row.user_name || 'System'} size="xs" />
                        <span className="min-w-0">
                          <span className="block truncate text-[12px] font-semibold text-ink-800">
                            {row.user_name || 'System'}
                          </span>
                          {row.user_role && <RoleBadge role={row.user_role} />}
                        </span>
                      </span>
                    </td>
                    <td className="max-w-[320px] text-[12px]">{row.action}</td>
                    <td>
                      {row.entity_type ? (
                        <span className="chip bg-lav-50 text-brand-700">
                          {ENTITY_LABELS[row.entity_type] || row.entity_type}
                          {row.entity_id ? ` #${row.entity_id}` : ''}
                        </span>
                      ) : (
                        <span className="text-ink-300">—</span>
                      )}
                    </td>
                    <td className="text-[11.5px] text-ink-400">{row.ip_address || '—'}</td>
                    <td className="whitespace-nowrap text-[11.5px] text-ink-500" title={formatDateTime(row.created_at)}>
                      {relativeTime(row.created_at)}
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
    </div>
  )
}
