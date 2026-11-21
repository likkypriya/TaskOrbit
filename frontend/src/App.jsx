import { useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'

import ProtectedRoute, { RoleRoute } from './components/ProtectedRoute'
import ActivityLog from './pages/ActivityLog'
import Calendar from './pages/Calendar'
import Dashboard from './pages/Dashboard'
import Login from './pages/Login'
import NotFound from './pages/NotFound'
import Notifications from './pages/Notifications'
import ProjectDetail from './pages/ProjectDetail'
import Projects from './pages/Projects'
import Reports from './pages/Reports'
import Settings from './pages/Settings'
import Signup from './pages/Signup'
import Tasks from './pages/Tasks'
import Team from './pages/Team'
import Users from './pages/Users'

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
            <RoleRoute roles={['admin']}>
              <ActivityLog />
            </RoleRoute>
          )}
        />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}
