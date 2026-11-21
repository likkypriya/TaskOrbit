import { useEffect } from 'react'
import { X } from 'lucide-react'

const SIZES = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' }

export default function Modal({
  open, onClose, title, description, children, footer, size = 'md',
}) {
  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 sm:items-center">
      <div
        className="fixed inset-0 bg-ink-950/45 backdrop-blur-[2px]"
        onClick={() => onClose?.()}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`pop-in relative my-8 w-full ${SIZES[size]} overflow-hidden rounded-2xl border border-line bg-white shadow-[0_40px_80px_-40px_rgba(15,23,42,0.6)]`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-[16px] font-bold text-ink-900">{title}</h2>
            {description && <p className="mt-0.5 text-[12.5px] text-ink-400">{description}</p>}
          </div>
          <button
            type="button"
            onClick={() => onClose?.()}
            className="grid h-8 w-8 place-items-center rounded-lg text-ink-400 transition-colors hover:bg-lav-100 hover:text-ink-700"
            aria-label="Close dialog"
          >
            <X size={16} />
          </button>
        </div>
        <div className="max-h-[65vh] overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line bg-mist px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}
