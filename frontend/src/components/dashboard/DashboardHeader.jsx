import { CalendarDays, Sparkles } from 'lucide-react'

import { useAuth } from '../../context/AuthContext'
import { ROLE_META } from '../../lib/format'

function greetingMeta() {
  const hour = new Date().getHours()
  if (hour < 12) {
    return {
      text: 'Good morning',
      icon: Sparkles,
      gradient: 'from-amber-400 via-orange-500 to-brand-600',
      shadow: 'shadow-orange-500/25',
    }
  }
  if (hour < 18) {
    return {
      text: 'Good afternoon',
      icon: Sparkles,
      gradient: 'from-brand-500 via-indigo-600 to-sky-500',
      shadow: 'shadow-brand-500/25',
    }
  }
  return {
    text: 'Good evening',
    icon: Sparkles,
    gradient: 'from-violet-600 via-purple-600 to-indigo-900',
    shadow: 'shadow-purple-500/25',
  }
}

export default function DashboardHeader({ subtitle, actions }) {
  const { user } = useAuth()
  const meta = greetingMeta()
  const today = new Date().toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })

  return (
    <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <p className="inline-flex items-center gap-2 text-[11.5px] font-semibold text-brand-600">
          <CalendarDays size={13} /> {today}
        </p>
        <div className="mt-1.5 flex items-center gap-3">
          <div
            className={`relative grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br ${meta.gradient} text-white shadow-md ${meta.shadow} ring-1 ring-white/30 transition-transform duration-200 hover:scale-105`}
          >
            <span className="pointer-events-none absolute inset-0 rounded-2xl bg-gradient-to-t from-transparent via-white/10 to-white/30" />
            <meta.icon size={19} className="relative drop-shadow-sm" />
          </div>
          <h1 className="text-[23px] font-extrabold tracking-tight text-ink-900 sm:text-[26px]">
            {meta.text}, {user?.name?.split(' ')[0]}
          </h1>
        </div>
        <p className="mt-1 text-[13px] text-ink-400">
          {subtitle || `Here is how your ${ROLE_META[user?.role]?.label.toLowerCase()} workspace is doing today.`}
        </p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
