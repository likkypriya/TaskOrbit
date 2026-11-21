export default function ChartCard({ title, subtitle, action, children, height = 260, empty, emptyLabel }) {
  return (
    <section className="card p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="section-title">{title}</h2>
          {subtitle && <p className="mt-0.5 text-[11.5px] text-ink-400">{subtitle}</p>}
        </div>
        {action}
      </div>
      {empty ? (
        <div
          className="flex items-center justify-center rounded-xl border border-dashed border-line bg-mist text-[12.5px] text-ink-400"
          style={{ height }}
        >
          {emptyLabel || 'No data for this period yet.'}
        </div>
      ) : (
        <div style={{ height }}>{children}</div>
      )}
    </section>
  )
}

export function ChartTooltip({ active, payload, label, suffix = '' }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2 shadow-lg">
      {label && <p className="mb-1 text-[11px] font-bold text-ink-700">{label}</p>}
      {payload.map((entry) => (
        <p key={entry.dataKey || entry.name} className="flex items-center gap-1.5 text-[11.5px] text-ink-500">
          <span
            className="h-2 w-2 rounded-full"
            style={{ background: entry.color || entry.payload?.fill || '#6366f1' }}
          />
          <span className="capitalize">{entry.name}:</span>
          <span className="font-semibold text-ink-800">
            {entry.value}
            {suffix}
          </span>
        </p>
      ))}
    </div>
  )
}
