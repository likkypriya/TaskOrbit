import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'

import ProtectedRoute, { FullPageLoader, RoleRoute } from './components/ProtectedRoute'

/**
 * Each page is loaded on demand, so the first paint only ships the shell and
 * the page being opened instead of every screen and chart at once.
 *
 * A new deploy replaces every hashed chunk file. A tab opened before the deploy
 * still asks for the old filenames, and the import fails — which used to make
 * sign-in look like a dead button. Reload once to pick up the matching build;
 * the session flag keeps a genuine error from turning into a reload loop.
 */
const RELOAD_FLAG = 'taskorbit.chunk-reload'

function lazyPage(factory) {
  return lazy(async () => {
    try {
      const module = await factory()
      sessionStorage.removeItem(RELOAD_FLAG)
      return module
    } catch (error) {
      if (!sessionStorage.getItem(RELOAD_FLAG)) {
        sessionStorage.setItem(RELOAD_FLAG, '1')
        window.location.reload()
      }
      throw error
    }
  })
}

const ActivityLog = lazyPage(() => import('./pages/ActivityLog'))
const Calendar = lazyPage(() => import('./pages/Calendar'))
const Dashboard = lazyPage(() => import('./pages/Dashboard'))
const Login = lazyPage(() => import('./pages/Login'))
const NotFound = lazyPage(() => import('./pages/NotFound'))
const Notifications = lazyPage(() => import('./pages/Notifications'))
const ProjectDetail = lazyPage(() => import('./pages/ProjectDetail'))
const Projects = lazyPage(() => import('./pages/Projects'))
const Reports = lazyPage(() => import('./pages/Reports'))
const Settings = lazyPage(() => import('./pages/Settings'))
const Signup = lazyPage(() => import('./pages/Signup'))
const Tasks = lazyPage(() => import('./pages/Tasks'))
const Team = lazyPage(() => import('./pages/Team'))
const Users = lazyPage(() => import('./pages/Users'))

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
