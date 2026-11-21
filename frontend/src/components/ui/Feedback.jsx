import { Loader2 } from 'lucide-react'

export function Spinner({ size = 18, className = '' }) {
  return <Loader2 size={size} className={`animate-spin ${className}`} />
}

export function LoadingBlock({ label = 'Loading…', rows = 3 }) {
  return (
    <div className="card p-5" role="status" aria-label={label}>
      <div className="flex items-center gap-2 text-[13px] font-medium text-ink-400">
        <Spinner size={15} /> {label}
      </div>
      <div className="mt-4 space-y-2.5">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="skeleton h-9 w-full" />
        ))}
      </div>
    </div>
  )
}

export function InlineLoader({ label = 'Loading…' }) {
  return (
    <span className="inline-flex items-center gap-2 text-[12.5px] text-ink-400">
      <Spinner size={13} /> {label}
    </span>
  )
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="card border-rose-100 bg-rose-50/60 p-5">
      <p className="text-[13px] font-semibold text-rose-700">Something went wrong</p>
      <p className="mt-1 text-[12.5px] text-rose-600">
        {error?.message || 'The request could not be completed.'}
      </p>
      {onRetry && (
        <button type="button" className="btn-ghost mt-3" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  )
}
