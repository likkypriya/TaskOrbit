import { ArrowDownRight, ArrowUpRight } from 'lucide-react'

const TONES = {
  brand: {
    icon: 'bg-brand-50 text-brand-600 ring-1 ring-brand-100',
    bar: 'from-brand-500 to-violet-500',
  },
  amber: {
    icon: 'bg-amber-50 text-amber-600 ring-1 ring-amber-100',
    bar: 'from-amber-400 to-orange-500',
  },
  emerald: {
    icon: 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100',
    bar: 'from-emerald-400 to-teal-500',
  },
  rose: {
    icon: 'bg-rose-50 text-rose-600 ring-1 ring-rose-100',
    bar: 'from-rose-400 to-red-500',
  },
  ink: {
    icon: 'bg-ink-900/5 text-ink-600 ring-1 ring-ink-900/10',
    bar: 'from-ink-700 to-ink-500',
  },
}

export default function StatCard({
  label, value, icon: Icon, tone = 'brand', hint, trend, progress,
}) {
  const palette = TONES[tone] || TONES.brand
  return (
    <div className="card card-hover relative overflow-hidden p-4">
      <div
        className={`pointer-events-none absolute -right-10 -top-12 h-28 w-28 rounded-full bg-gradient-to-br ${palette.bar} opacity-[0.07]`}
      />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[11.5px] font-semibold uppercase tracking-[0.09em] text-ink-400">
            {label}
          </p>
          <p className="mt-1.5 text-[26px] font-extrabold leading-none tracking-tight text-ink-900">
            {value}
          </p>
          {hint && <p className="mt-1.5 truncate text-[11.5px] text-ink-400">{hint}</p>}
        </div>
        {Icon && (
          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${palette.icon}`}>
            <Icon size={18} />
          </span>
        )}
      </div>
      {typeof progress === 'number' && (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-lav-100">
          <div
            className={`h-full rounded-full bg-gradient-to-r ${palette.bar} transition-all duration-500`}
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </div>
      )}
      {trend && (
        <p
          className={`mt-2 flex items-center gap-1 text-[11.5px] font-semibold ${
            trend.direction === 'down' ? 'text-rose-600' : 'text-emerald-600'
          }`}
        >
          {trend.direction === 'down' ? <ArrowDownRight size={13} /> : <ArrowUpRight size={13} />}
          {trend.value}
        </p>
      )}
    </div>
  )
}
