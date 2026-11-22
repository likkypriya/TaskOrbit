import { useCallback, useEffect, useRef, useState } from 'react'
import {
  CalendarClock, CalendarDays, Download, FileUp, History, MessageSquare, Paperclip,
  Send, Trash2, UserRound,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import { useToast } from '../../context/ToastContext'
import {
  dueLabel, formatDate, formatDateTime, isOverdue, PRIORITIES, relativeTime, STATUSES,
} from '../../lib/format'
import { api } from '../../services/api'
import Avatar from '../ui/Avatar'
import { PriorityBadge, StatusBadge } from '../ui/Badge'
import Drawer from '../ui/Drawer'
import EmptyState from '../ui/EmptyState'
import { InlineLoader, Spinner } from '../ui/Feedback'
import ProgressBar from '../ui/ProgressBar'

const TABS = [
  { key: 'comments', label: 'Comments', icon: MessageSquare },
  { key: 'files', label: 'Files', icon: Paperclip },
  { key: 'history', label: 'History', icon: History },
]

export default function TaskDrawer({ taskId, open, onClose, onChanged }) {
  const toast = useToast()
  const fileInput = useRef(null)
  const [task, setTask] = useState(null)
  const [comments, setComments] = useState([])
  const [attachments, setAttachments] = useState([])
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState('comments')
  const [comment, setComment] = useState('')
  const [sending, setSending] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [statusBusy, setStatusBusy] = useState(false)

  const loadAll = useCallback(async () => {
    if (!taskId) return
    setLoading(true)
    try {
      // One request returns the task with its comments, files and history.
      const response = await api.get('/tasks/details', { ids: String(taskId) })
      const detail = (response.data || [])[0]
      if (!detail) throw new Error('You do not have access to this task.')
      setTask(detail.task)
      setComments(detail.comments || [])
      setAttachments(detail.attachments || [])
      setHistory(detail.history || [])
    } catch (error) {
      toast.error(error.message)
    } finally {
      setLoading(false)
    }
  }, [taskId, toast])

  useEffect(() => {
    if (open && taskId) {
      setTab('comments')
      setComment('')
      loadAll()
    } else {
      setTask(null)
    }
  }, [open, taskId, loadAll])

  const changeStatus = async (status) => {
    if (!task || status === task.status) return
    setStatusBusy(true)
    try {
      const response = await api.patch(`/tasks/${task.task_id}/status`, { status })
      setTask(response.data)
      toast.success(response.message)
      onChanged?.()
      loadAll()
    } catch (error) {
      toast.error(error.message)
    } finally {
      setStatusBusy(false)
    }
  }

  const submitComment = async (event) => {
    event.preventDefault()
    if (!comment.trim()) return
    setSending(true)
    try {
      await api.post(`/tasks/${task.task_id}/comments`, { comment_text: comment.trim() })
      setComment('')
      const list = await api.get(`/tasks/${task.task_id}/comments`)
      setComments(list.data || [])
      toast.success('Comment added.')
    } catch (error) {
      toast.error(error.message)
    } finally {
      setSending(false)
    }
  }

  const uploadFile = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    const formData = new FormData()
    formData.append('file', file)
    setUploading(true)
    try {
      await api.upload(`/tasks/${task.task_id}/attachments`, formData)
      const list = await api.get(`/tasks/${task.task_id}/attachments`)
      setAttachments(list.data || [])
      toast.success('File uploaded.')
    } catch (error) {
      toast.error(error.message)
    } finally {
      setUploading(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const deleteAttachment = async (attachment) => {
    try {
      await api.delete(`/attachments/${attachment.attachment_id}`)
      setAttachments((current) => current.filter((item) => item.attachment_id !== attachment.attachment_id))
      toast.success('Attachment deleted.')
    } catch (error) {
      toast.error(error.message)
    }
  }

  const downloadAttachment = async (attachment) => {
    try {
      await api.download(`/attachments/${attachment.attachment_id}/download`, attachment.file_name)
    } catch (error) {
      toast.error(error.message)
    }
  }

  const deleteComment = async (commentId) => {
    try {
      await api.delete(`/comments/${commentId}`)
      setComments((current) => current.filter((item) => item.comment_id !== commentId))
      toast.success('Comment deleted.')
    } catch (error) {
      toast.error(error.message)
    }
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={task?.title || 'Task'}
      subtitle={task ? `${task.project_name} · ${task.status}` : 'Loading task…'}
      width="max-w-2xl"
    >
      {loading && !task && <InlineLoader label="Loading task details…" />}

      {task && (
        <div className="space-y-4">
          <div className="card p-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={task.status} />
              <PriorityBadge priority={task.priority} />
              {isOverdue(task) && (
                <span className="chip bg-rose-50 text-rose-700 ring-1 ring-rose-200">
                  <CalendarClock size={11} /> {dueLabel(task)}
                </span>
              )}
              <Link
                to={`/projects/${task.project_id}`}
                className="ml-auto text-[11.5px] font-semibold text-brand-600 hover:text-brand-700"
              >
                Open project
              </Link>
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-3 text-[12px]">
              <div className="flex items-center gap-2">
                <UserRound size={13} className="text-ink-300" />
                <span className="text-ink-400">Assignee</span>
                <span className="ml-auto flex items-center gap-1.5 font-semibold text-ink-800">
                  {task.assignee_name ? (
                    <>
                      <Avatar name={task.assignee_name} size="xs" /> {task.assignee_name}
                    </>
                  ) : 'Unassigned'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <CalendarDays size={13} className="text-ink-300" />
                <span className="text-ink-400">Deadline</span>
                <span className={`ml-auto font-semibold ${isOverdue(task) ? 'text-rose-600' : 'text-ink-800'}`}>
                  {formatDate(task.deadline)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <CalendarDays size={13} className="text-ink-300" />
                <span className="text-ink-400">Start date</span>
                <span className="ml-auto font-semibold text-ink-800">{formatDate(task.start_date)}</span>
              </div>
              <div className="flex items-center gap-2">
                <History size={13} className="text-ink-300" />
                <span className="text-ink-400">Updated</span>
                <span className="ml-auto font-semibold text-ink-800">{relativeTime(task.updated_at)}</span>
              </div>
            </div>

            <div className="mt-3.5">
              <ProgressBar value={task.progress} label="Task progress" showValue tone={task.status === 'Completed' ? 'emerald' : 'brand'} />
            </div>

            {task.can_update_status && (
              <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-line pt-3.5">
                <span className="text-[11.5px] font-semibold text-ink-500">Update status</span>
                <div className="ml-auto flex flex-wrap gap-1.5">
                  {STATUSES.map((status) => (
                    <button
                      key={status}
                      type="button"
                      disabled={statusBusy || task.status === status}
                      onClick={() => changeStatus(status)}
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                        task.status === status
                          ? 'bg-brand-600 text-white'
                          : 'bg-lav-50 text-ink-500 hover:bg-lav-100 hover:text-brand-700'
                      } disabled:cursor-default`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <section className="card p-4">
            <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-ink-400">Description</h3>
            <p className="mt-2 whitespace-pre-line text-[12.5px] leading-relaxed text-ink-600">
              {task.description || 'No description was provided for this task.'}
            </p>
            <p className="mt-3 border-t border-line pt-2.5 text-[10.5px] text-ink-400">
              Created by {task.creator_name || 'system'} · {formatDateTime(task.created_at)}
            </p>
          </section>

          <div className="card overflow-hidden">
            <div className="flex border-b border-line">
              {TABS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  className={`flex flex-1 items-center justify-center gap-1.5 px-3 py-2.5 text-[12px] font-semibold transition-colors ${
                    tab === item.key
                      ? 'border-b-2 border-brand-500 bg-brand-50/50 text-brand-700'
                      : 'text-ink-400 hover:bg-lav-50 hover:text-ink-700'
                  }`}
                >
                  <item.icon size={13} />
                  {item.label}
                  {item.key === 'comments' && comments.length > 0 && (
                    <span className="rounded-full bg-lav-100 px-1.5 text-[10px] text-brand-700">{comments.length}</span>
                  )}
                  {item.key === 'files' && attachments.length > 0 && (
                    <span className="rounded-full bg-lav-100 px-1.5 text-[10px] text-brand-700">{attachments.length}</span>
                  )}
                </button>
              ))}
            </div>

            {tab === 'comments' && (
              <div className="p-4">
                {comments.length === 0 ? (
                  <EmptyState icon={MessageSquare} title="No comments yet" description="Share an update so everyone stays in sync." />
                ) : (
                  <ul className="space-y-3">
                    {comments.map((item) => (
                      <li key={item.comment_id} className="group flex gap-2.5">
                        <Avatar name={item.user_name || 'Unknown'} size="xs" />
                        <div className="min-w-0 flex-1 rounded-xl bg-mist px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <span className="text-[11.5px] font-bold text-ink-800">{item.user_name}</span>
                            <span className="text-[10px] text-ink-400">{relativeTime(item.created_at)}</span>
                            <button
                              type="button"
                              onClick={() => deleteComment(item.comment_id)}
                              className="ml-auto text-ink-300 opacity-0 transition-opacity hover:text-rose-600 group-hover:opacity-100"
                              aria-label="Delete comment"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                          <p className="mt-1 whitespace-pre-line text-[12px] leading-relaxed text-ink-600">
                            {item.comment_text}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                {task.can_update_status && (
                  <form onSubmit={submitComment} className="mt-3 border-t border-line pt-3">
                    <textarea
                      value={comment}
                      onChange={(event) => setComment(event.target.value)}
                      placeholder="Add a comment or update…"
                      className="field min-h-[70px] resize-y text-[12.5px]"
                      maxLength={5000}
                    />
                    <div className="mt-2 flex justify-end">
                      <button type="submit" className="btn-primary" disabled={sending || !comment.trim()}>
                        {sending ? <Spinner size={13} /> : <Send size={13} />} Post comment
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {tab === 'files' && (
              <div className="p-4">
                {attachments.length === 0 ? (
                  <EmptyState icon={Paperclip} title="No files attached" description="Upload briefs, screenshots or documents for this task." />
                ) : (
                  <ul className="space-y-2">
                    {attachments.map((item) => (
                      <li key={item.attachment_id} className="flex items-center gap-2.5 rounded-xl border border-line px-3 py-2.5">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-lav-100 text-brand-600">
                          <Paperclip size={14} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12px] font-semibold text-ink-800">{item.file_name}</p>
                          <p className="text-[10px] text-ink-400">
                            {(item.file_size / 1024).toFixed(1)} KB · {item.uploaded_by_name} · {relativeTime(item.uploaded_at)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => downloadAttachment(item)}
                          className="icon-btn !h-7 !w-7"
                          aria-label={`Download ${item.file_name}`}
                        >
                          <Download size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteAttachment(item)}
                          className="icon-btn !h-7 !w-7 hover:!border-rose-200 hover:!bg-rose-50 hover:!text-rose-600"
                          aria-label={`Delete ${item.file_name}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {task.can_update_status && (
                  <div className="mt-3 border-t border-line pt-3">
                    <input ref={fileInput} type="file" className="hidden" onChange={uploadFile} />
                    <button
                      type="button"
                      className="btn-ghost w-full"
                      onClick={() => fileInput.current?.click()}
                      disabled={uploading}
                    >
                      {uploading ? <Spinner size={13} /> : <FileUp size={14} />} Upload a file
                    </button>
                    <p className="mt-1.5 text-center text-[10.5px] text-ink-400">
                      Images, PDF, Office documents, text, CSV or archives · up to 10 MB
                    </p>
                  </div>
                )}
              </div>
            )}

            {tab === 'history' && (
              <div className="p-4">
                {history.length === 0 ? (
                  <EmptyState icon={History} title="No history yet" description="Status changes and edits will be recorded here." />
                ) : (
                  <ol className="relative space-y-3 before:absolute before:left-[5px] before:top-2 before:h-[calc(100%-16px)] before:w-px before:bg-line">
                    {history.map((entry) => (
                      <li key={entry.activity_id} className="relative pl-5">
                        <span className="absolute left-0 top-1.5 h-2 w-2 rounded-full bg-brand-400 ring-2 ring-white" />
                        <p className="text-[12px] text-ink-700">{entry.action}</p>
                        <p className="text-[10px] text-ink-400">
                          {entry.user_name || 'System'} · {relativeTime(entry.created_at)}
                        </p>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </Drawer>
  )
}
