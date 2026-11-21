import { useState } from 'react'
import { Bell, CheckCheck, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import EmptyState from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/Feedback'
import PageHeader from '../components/ui/PageHeader'
import { useToast } from '../context/ToastContext'
import { useResource } from '../hooks/useApi'
import { formatDateTime, relativeTime } from '../lib/format'
import { api } from '../services/api'

export default function Notifications() {
  const toast = useToast()
  const navigate = useNavigate()
  const [filter, setFilter] = useState('all')

  const { data, loading, error, reload } = useResource(
    () => api.get('/notifications', { limit: 100, unread_only: filter === 'unread' ? 1 : '' }),
    [filter],
  )
  const items = data?.items || []

  const markRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`)
      reload()
    } catch (err) {
      toast.error(err.message)
    }
  }

  const markAll = async () => {
    try {
      await api.patch('/notifications/read-all')
      toast.success('All notifications marked as read.')
      reload()
    } catch (err) {
      toast.error(err.message)
    }
  }

  const remove = async (id) => {
    try {
      await api.delete(`/notifications/${id}`)
      reload()
    } catch (err) {
      toast.error(err.message)
    }
  }

  const clearAll = async () => {
    try {
      await api.delete('/notifications')
      toast.success('Notifications cleared.')
      reload()
    } catch (err) {
      toast.error(err.message)
    }
  }

  return (
    <div className="fade-in">
      <PageHeader
        icon={Bell}
        title="Notifications"
        subtitle="Assignment updates, comments and deadline reminders."
        actions={(
          <>
            <button type="button" className="btn-ghost" onClick={markAll} disabled={!data?.unread}>
              <CheckCheck size={14} /> Mark all read
            </button>
            <button type="button" className="btn-ghost !text-rose-600 hover:!border-rose-200 hover:!bg-rose-50" onClick={clearAll} disabled={!items.length}>
              <Trash2 size={14} /> Clear all
            </button>
          </>
        )}
      />

      <div className="mb-4 flex gap-1 rounded-xl border border-line bg-white p-1">
        {[
          ['all', 'All'],
          ['unread', `Unread${data?.unread ? ` (${data.unread})` : ''}`],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-lg px-3.5 py-2 text-[12.5px] font-semibold transition-colors ${
              filter === key ? 'bg-brand-50 text-brand-700' : 'text-ink-400 hover:bg-lav-50 hover:text-ink-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <section className="card overflow-hidden">
          {loading && !data ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 5 }).map((_, index) => <div key={index} className="skeleton h-14 w-full" />)}
            </div>
          ) : items.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={Bell}
                title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
                description="You will be notified when tasks are assigned, commented on or due soon."
              />
            </div>
          ) : (
            <ul className="divide-y divide-line/70">
              {items.map((item) => (
                <li
                  key={item.notification_id}
                  className={`group flex items-start gap-3 px-4 py-3 transition-colors sm:px-5 ${
                    item.is_read ? 'bg-white' : 'bg-brand-50/40'
                  }`}
                >
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.is_read ? 'bg-ink-200' : 'bg-brand-500'}`} />
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    onClick={() => {
                      if (!item.is_read) markRead(item.notification_id)
                      if (item.link) navigate(item.link)
                    }}
                  >
                    <p className="text-[12.5px] leading-snug text-ink-700">{item.message}</p>
                    <p className="mt-0.5 text-[10.5px] text-ink-400" title={formatDateTime(item.created_at)}>
                      {relativeTime(item.created_at)}
                    </p>
                  </button>
                  <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                    {!item.is_read && (
                      <button
                        type="button"
                        onClick={() => markRead(item.notification_id)}
                        className="icon-btn !h-7 !w-7"
                        aria-label="Mark as read"
                        title="Mark as read"
                      >
                        <CheckCheck size={13} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => remove(item.notification_id)}
                      className="icon-btn !h-7 !w-7 hover:!border-rose-200 hover:!bg-rose-50 hover:!text-rose-600"
                      aria-label="Delete notification"
                      title="Delete"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}
