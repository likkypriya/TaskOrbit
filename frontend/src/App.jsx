import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'

import ProtectedRoute, { FullPageLoader, RoleRoute } from './components/ProtectedRoute'

// Each page is loaded on demand, so the first paint only ships the shell and
// the page being opened instead of every screen and chart at once.
const ActivityLog = lazy(() => import('./pages/ActivityLog'))
const Calendar = lazy(() => import('./pages/Calendar'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Login = lazy(() => import('./pages/Login'))
const NotFound = lazy(() => import('./pages/NotFound'))
const Notifications = lazy(() => import('./pages/Notifications'))
const ProjectDetail = lazy(() => import('./pages/ProjectDetail'))
const Projects = lazy(() => import('./pages/Projects'))
const Reports = lazy(() => import('./pages/Reports'))
const Settings = lazy(() => import('./pages/Settings'))
const Signup = lazy(() => import('./pages/Signup'))
const Tasks = lazy(() => import('./pages/Tasks'))
const Team = lazy(() => import('./pages/Team'))
const Users = lazy(() => import('./pages/Users'))

export default function App() {
  useEffect(() => {
    document.title = 'TaskOrbit | Smart Project Hub'

    const favicon = document.querySelector("link[rel='icon']") || document.createElement('link')
    favicon.setAttribute('rel', 'icon')
    favicon.setAttribute('type', 'image/svg+xml')
    favicon.setAttribute('href', '/favicon.svg')

    if (!document.head.contains(favicon)) {
      document.head.appendChild(favicon)
    }
  }, [])

  return (
    <Suspense fallback={<FullPageLoader />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route element={<ProtectedRoute />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/projects/:projectId" element={<ProjectDetail />} />
          <Route path="/tasks" element={<Tasks />} />
          <Route path="/team" element={<Team />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/settings" element={<Settings />} />
          <Route
            path="/users"
            element={(
              <RoleRoute roles={['admin']}>
                <Users />
              </RoleRoute>
            )}
          />
          <Route
            path="/activity"
            element={(
              <RoleRoute roles={['admin', 'manager']}>
                <ActivityLog />
              </RoleRoute>
            )}
          />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Suspense>
  )
}
