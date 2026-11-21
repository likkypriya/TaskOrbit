import { ChevronLeft, ChevronRight } from 'lucide-react'

export default function Pagination({ page, perPage, total, onChange }) {
  const pages = Math.max(1, Math.ceil(total / perPage))
  if (total === 0) return null
  const from = (page - 1) * perPage + 1
  const to = Math.min(total, page * perPage)

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-line px-4 py-3 sm:flex-row">
      <p className="text-[11.5px] text-ink-400">
        Showing <span className="font-semibold text-ink-600">{from}–{to}</span> of{' '}
        <span className="font-semibold text-ink-600">{total}</span>
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="icon-btn !h-8 !w-8 disabled:opacity-40"
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft size={15} />
        </button>
        <span className="text-[11.5px] font-semibold text-ink-500">
          Page {page} of {pages}
        </span>
        <button
          type="button"
          className="icon-btn !h-8 !w-8 disabled:opacity-40"
          onClick={() => onChange(page + 1)}
          disabled={page >= pages}
          aria-label="Next page"
        >
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  )
}
