import { Inbox } from 'lucide-react'

export default function EmptyState({
  icon: Icon = Inbox, title = 'Nothing here yet', description, action,
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-mist px-6 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-lav-100 text-brand-600">
        <Icon size={22} />
      </span>
      <h3 className="mt-3 text-[14px] font-bold text-ink-800">{title}</h3>
      {description && (
        <p className="mt-1 max-w-sm text-[12.5px] leading-relaxed text-ink-400">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
