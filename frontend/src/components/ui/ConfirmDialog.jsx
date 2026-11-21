import { AlertTriangle } from 'lucide-react'

import Modal from './Modal'

export default function ConfirmDialog({
  open, onClose, onConfirm, title = 'Are you sure?', message, confirmLabel = 'Delete',
  busy = false,
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={(
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn-danger" onClick={onConfirm} disabled={busy}>
            {busy ? 'Working…' : confirmLabel}
          </button>
        </>
      )}
    >
      <div className="flex gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-rose-100">
          <AlertTriangle size={18} />
        </span>
        <p className="text-[13.5px] leading-relaxed text-ink-600">{message}</p>
      </div>
    </Modal>
  )
}
