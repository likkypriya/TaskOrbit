import {
  Activity, BarChart3, Bell, CalendarDays, FolderKanban, LayoutDashboard, ListChecks,
  LogOut, Settings, UserCog, UsersRound, X,
} from 'lucide-react'
import { NavLink, useNavigate } from 'react-router-dom'

import { useAuth } from '../../context/AuthContext'
import { ROLE_META } from '../../lib/format'
import Avatar from '../ui/Avatar'
import BrandLogo from '../ui/BrandLogo'

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/tasks', label: 'Tasks', icon: ListChecks },
  { to: '/team', label: 'My Team', icon: UsersRound },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/notifications', label: 'Notifications', icon: Bell },
]

const ADMIN_ITEMS = [
  { to: '/users', label: 'User Management', icon: UserCog, roles: ['admin'] },
  { to: '/activity', label: 'Activity Log', icon: Activity, roles: ['admin', 'manager'] },
]

function NavItem({ item, collapsed, onNavigate }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      className={({ isActive }) =>
        `nav-link ${isActive ? 'nav-link-active' : ''} ${collapsed ? 'justify-center px-0' : ''}`
      }
    >
      <Icon size={18} className="shrink-0" />
      {!collapsed && <span className="truncate">{item.label}</span>}
    </NavLink>
  )
}

export default function Sidebar({ collapsed, mobileOpen, onCloseMobile }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const adminItems = ADMIN_ITEMS.filter((item) => item.roles.includes(user?.role))

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-ink-950/50 backdrop-blur-[2px] lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col bg-gradient-to-b from-ink-950 via-ink-900 to-brand-900 transition-[width,transform] duration-300 lg:translate-x-0 ${
          collapsed ? 'lg:w-[84px]' : 'lg:w-[264px]'
        } w-[264px] ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-16 top-24 h-56 w-56 rounded-full bg-brand-500/20 blur-3xl" />
          <div className="absolute -right-20 bottom-10 h-56 w-56 rounded-full bg-violet-500/15 blur-3xl" />
        </div>

        <div
          className={`relative flex h-16 items-center px-4 transition-all duration-200 ${
            collapsed ? 'lg:px-0 lg:justify-center' : 'justify-between'
          }`}
        >
          <NavLink
            to="/dashboard"
            className={`group flex items-center gap-3 transition-opacity hover:opacity-95 ${
              collapsed ? 'justify-center' : 'min-w-0 flex-1'
            }`}
            title="TaskOrbit"
          >
            <BrandLogo size="md" animated={true} />
            {!collapsed && (
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-[15.5px] font-black tracking-tight text-white group-hover:text-brand-100 transition-colors">
                    TaskOrbit
                  </span>
                  <span className="rounded-full bg-brand-400/20 px-1.5 py-0.5 text-[8.5px] font-bold uppercase tracking-wider text-brand-300 ring-1 ring-inset ring-brand-400/30">
                    HUB
                  </span>
                </div>
                <p className="truncate text-[10px] font-medium uppercase tracking-[0.16em] text-brand-200/70">
                  Task Management
                </p>
              </div>
            )}
          </NavLink>
          <button
            type="button"
            onClick={onCloseMobile}
            className="ml-auto grid h-8 w-8 place-items-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X size={16} />
          </button>
        </div>

        <nav className="relative flex-1 space-y-1 overflow-y-auto px-3 pb-4 pt-2">
          {!collapsed && (
            <p className="px-3 pb-1.5 pt-2 text-[10px] font-bold uppercase tracking-[0.14em] text-white/35">
              Workspace
            </p>
          )}
          {NAV_ITEMS.map((item) => (
            <NavItem key={item.to} item={item} collapsed={collapsed} onNavigate={onCloseMobile} />
          ))}

          {adminItems.length > 0 && (
            <>
              {!collapsed && (
                <p className="px-3 pb-1.5 pt-5 text-[10px] font-bold uppercase tracking-[0.14em] text-white/35">
                  Administration
                </p>
              )}
              {collapsed && <div className="mx-auto my-2 h-px w-8 bg-white/10" />}
              {adminItems.map((item) => (
                <NavItem key={item.to} item={item} collapsed={collapsed} onNavigate={onCloseMobile} />
              ))}
            </>
          )}
        </nav>

        <div className="relative border-t border-white/10 p-3">
          <div className={`flex items-center gap-2.5 rounded-xl px-2 py-2 ${collapsed ? 'justify-center' : ''}`}>
            <Avatar name={user?.name} size="sm" />
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-semibold text-white">{user?.name}</p>
                <p className="truncate text-[10.5px] text-brand-200/70">
                  {ROLE_META[user?.role]?.label}
                </p>
              </div>
            )}
            {!collapsed && (
              <NavLink
                to="/settings"
                title="Settings"
                className="grid h-8 w-8 place-items-center rounded-lg text-white/60 transition-colors hover:bg-white/10 hover:text-white"
              >
                <Settings size={15} />
              </NavLink>
            )}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Log out"
            className={`mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[12.5px] font-medium text-white/60 transition-colors hover:bg-rose-500/15 hover:text-rose-200 ${
              collapsed ? 'justify-center px-0' : ''
            }`}
          >
            <LogOut size={16} />
            {!collapsed && 'Log out'}
          </button>
        </div>
      </aside>
    </>
  )
}
