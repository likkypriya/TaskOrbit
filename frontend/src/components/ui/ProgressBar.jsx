const TONES = {
  brand: 'from-brand-500 to-violet-500',
  emerald: 'from-emerald-400 to-emerald-600',
  amber: 'from-amber-400 to-amber-500',
  rose: 'from-rose-400 to-rose-600',
  ink: 'from-ink-700 to-ink-500',
}

export default function ProgressBar({
  value = 0, tone = 'brand', height = 'h-2', label, showValue = false,
}) {
  const percent = Math.min(100, Math.max(0, Math.round(Number(value) || 0)))
  return (
    <div>
      {(label || showValue) && (
        <div className="mb-1.5 flex items-center justify-between text-[11.5px] font-semibold">
          <span className="text-ink-500">{label}</span>
          {showValue && <span className="text-ink-700">{percent}%</span>}
        </div>
      )}
      <div className={`w-full overflow-hidden rounded-full bg-lav-100 ${height}`}>
        <div
          className={`h-full rounded-full bg-gradient-to-r ${TONES[tone] || TONES.brand} transition-all duration-500`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}
