import { Navigate, useLocation } from 'react-router-dom'

import { useAuth } from '../context/AuthContext'
import AppLayout from './layout/AppLayout'
import { Spinner } from './ui/Feedback'

export function FullPageLoader() {
  return (
    <div className="app-canvas flex min-h-screen flex-col items-center justify-center gap-3">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-violet-500 text-white">
        <Spinner size={22} />
      </span>
      <p className="text-[12.5px] font-medium text-ink-400">Preparing your workspace…</p>
    </div>
  )
}

export default function ProtectedRoute() {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <FullPageLoader />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <AppLayout />
}

export function RoleRoute({ roles, children }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (!roles.includes(user.role)) return <Navigate to="/dashboard" replace />
  return children
}
