export default function Field({ label, error, hint, required, children, className = '' }) {
  // The label wraps its control so the input gets an accessible name without
  // every call site having to generate and pass a matching id.
  return (
    <div className={className}>
      <label className="block">
        {label && (
          <span className="label">
            {label} {required && <span className="text-rose-500">*</span>}
          </span>
        )}
        {children}
      </label>
      {error && <p className="mt-1 text-[11px] font-medium text-rose-600">{error}</p>}
      {!error && hint && <p className="mt-1 text-[11px] text-ink-400">{hint}</p>}
    </div>
  )
}
