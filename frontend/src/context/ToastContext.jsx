import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'

const ToastContext = createContext(null)

const TONES = {
  success: {
    icon: CheckCircle2,
    ring: 'ring-emerald-200',
    iconColor: 'text-emerald-600',
    bar: 'bg-emerald-500',
  },
  error: {
    icon: AlertTriangle,
    ring: 'ring-rose-200',
    iconColor: 'text-rose-600',
    bar: 'bg-rose-500',
  },
  info: {
    icon: Info,
    ring: 'ring-brand-200',
    iconColor: 'text-brand-600',
    bar: 'bg-brand-500',
  },
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const counter = useRef(0)

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const push = useCallback(
    (message, tone = 'success') => {
      if (!message) return
      counter.current += 1
      const id = counter.current
      setToasts((current) => [...current.slice(-3), { id, message, tone }])
      window.setTimeout(() => dismiss(id), 4200)
    },
    [dismiss],
  )

  const value = useMemo(
    () => ({
      push,
      success: (message) => push(message, 'success'),
      error: (message) => push(message, 'error'),
      info: (message) => push(message, 'info'),
    }),
    [push],
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2.5">
        {toasts.map((toast) => {
          const tone = TONES[toast.tone] || TONES.info
          const Icon = tone.icon
          return (
            <div
              key={toast.id}
              className={`pop-in pointer-events-auto flex items-start gap-3 overflow-hidden rounded-xl bg-white px-4 py-3 shadow-[0_18px_40px_-18px_rgba(15,23,42,0.4)] ring-1 ${tone.ring}`}
              role="status"
            >
              <Icon size={18} className={`mt-0.5 shrink-0 ${tone.iconColor}`} />
              <p className="flex-1 text-[13px] font-medium leading-snug text-ink-700">
                {toast.message}
              </p>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                className="text-ink-300 transition-colors hover:text-ink-600"
                aria-label="Dismiss notification"
              >
                <X size={15} />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used inside ToastProvider')
  return context
}
