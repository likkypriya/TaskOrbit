export default function PageHeader({ title, subtitle, icon: Icon, actions, children }) {
  return (
    <div className="mb-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          {Icon && (
            <div className="relative grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 via-indigo-600 to-violet-600 text-white shadow-[0_8px_20px_-6px_rgba(99,102,241,0.5)] ring-1 ring-white/25 transition-transform duration-200 hover:scale-105">
              <span className="pointer-events-none absolute inset-0 rounded-2xl bg-gradient-to-b from-white/25 via-transparent to-black/10" />
              <span className="absolute -inset-0.5 rounded-2xl bg-gradient-to-r from-brand-500/30 to-violet-500/30 blur-sm -z-10" />
              <Icon size={20} className="relative drop-shadow-sm" />
            </div>
          )}
          <div>
            <h1 className="text-[22px] font-extrabold tracking-tight text-ink-900 sm:text-[24px]">
              {title}
            </h1>
            {subtitle && <p className="mt-0.5 text-[13px] text-ink-400">{subtitle}</p>}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  )
}
