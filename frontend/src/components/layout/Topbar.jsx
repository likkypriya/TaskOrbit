import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Bell, Check, ChevronDown, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Search,
  Settings, UserRound,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { ROLE_META, relativeTime } from '../../lib/format'
import { api } from '../../services/api'
import Avatar from '../ui/Avatar'
import BrandLogo from '../ui/BrandLogo'

function useClickOutside(onOutside) {
  const ref = useRef(null)
  useEffect(() => {
    const handler = (event) => {
      if (ref.current && !ref.current.contains(event.target)) onOutside()
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [onOutside])
  return ref
}

export default function Topbar({ collapsed, onToggleCollapse, onOpenMobile }) {
  const { user, logout } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [notifications, setNotifications] = useState({ items: [], unread: 0 })
  const [showNotifications, setShowNotifications] = useState(false)
  const [showMenu, setShowMenu] = useState(false)

  const closeNotifications = useCallback(() => setShowNotifications(false), [])
  const closeMenu = useCallback(() => setShowMenu(false), [])
  const notificationsRef = useClickOutside(closeNotifications)
  const menuRef = useClickOutside(closeMenu)

  const loadNotifications = useCallback(async () => {
    try {
      const response = await api.get('/notifications', { limit: 8 })
      setNotifications(response.data)
    } catch {
      /* a failed poll should not interrupt the page */
    }
  }, [])

  useEffect(() => {
    loadNotifications()
    const timer = window.setInterval(loadNotifications, 45000)
    return () => window.clearInterval(timer)
  }, [loadNotifications])

  const handleSearch = (event) => {
    event.preventDefault()
    const term = search.trim()
    navigate(term ? `/tasks?search=${encodeURIComponent(term)}` : '/tasks')
  }

  const handleMarkAll = async () => {
    try {
      await api.patch('/notifications/read-all')
      await loadNotifications()
      toast.success('All notifications marked as read.')
    } catch (error) {
      toast.error(error.message)
    }
  }

  const handleMarkOne = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`)
      await loadNotifications()
    } catch (error) {
      toast.error(error.message)
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-white/85 px-4 backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-2 lg:hidden">
        <button
          type="button"
          onClick={onOpenMobile}
          className="icon-btn"
          aria-label="Open navigation"
        >
          <Menu size={17} />
        </button>
        <Link to="/dashboard" className="flex items-center gap-2 pl-1 text-ink-900 transition-opacity hover:opacity-90">
          <BrandLogo size="xs" animated={true} />
          <span className="text-[14.5px] font-black tracking-tight">TaskOrbit</span>
        </Link>
      </div>
      <button
        type="button"
        onClick={onToggleCollapse}
        className="icon-btn hidden lg:inline-flex"
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
      </button>

      <form onSubmit={handleSearch} className="relative hidden max-w-md flex-1 md:block">
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-300" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search tasks, projects…"
          aria-label="Search tasks and projects"
          className="field !py-2 pl-9 pr-16 text-[13px]"
        />
        <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded-md border border-line bg-mist px-1.5 py-0.5 text-[10px] font-semibold text-ink-300 sm:block">
          Enter
        </kbd>
      </form>

      <div className="ml-auto flex items-center gap-2">
        <div className="relative" ref={notificationsRef}>
          <button
            type="button"
            onClick={() => {
              setShowNotifications((open) => !open)
              setShowMenu(false)
            }}
            className="icon-btn relative"
            aria-label={`Notifications${notifications.unread ? `, ${notifications.unread} unread` : ''}`}
          >
            <Bell size={17} />
            {notifications.unread > 0 && (
              <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9.5px] font-bold text-white ring-2 ring-white">
                {notifications.unread > 9 ? '9+' : notifications.unread}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="pop-in absolute right-0 mt-2 w-[340px] overflow-hidden rounded-2xl border border-line bg-white shadow-[0_30px_60px_-30px_rgba(15,23,42,0.5)]">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <p className="text-[13px] font-bold text-ink-800">Notifications</p>
                {notifications.unread > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAll}
                    className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-brand-600 hover:text-brand-700"
                  >
                    <Check size={12} /> Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-[320px] overflow-y-auto">
                {notifications.items.length === 0 && (
                  <p className="px-4 py-8 text-center text-[12.5px] text-ink-400">
                    You are all caught up.
                  </p>
                )}
                {notifications.items.map((item) => (
                  <button
                    key={item.notification_id}
                    type="button"
                    onClick={() => {
                      if (!item.is_read) handleMarkOne(item.notification_id)
                      setShowNotifications(false)
                      navigate(item.link || '/notifications')
                    }}
                    className={`flex w-full gap-2.5 border-b border-line/60 px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-lav-50 ${item.is_read ? 'bg-white' : 'bg-brand-50/40'
                      }`}
                  >
                    <span
                      className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${item.is_read ? 'bg-ink-200' : 'bg-brand-500'
                        }`}
                    />
                    <span className="min-w-0">
                      <span className="block text-[12.5px] leading-snug text-ink-700">
                        {item.message}
                      </span>
                      <span className="mt-0.5 block text-[10.5px] text-ink-400">
                        {relativeTime(item.created_at)}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
              <Link
                to="/notifications"
                onClick={() => setShowNotifications(false)}
                className="block border-t border-line bg-mist px-4 py-2.5 text-center text-[12px] font-semibold text-brand-600 hover:bg-lav-100"
              >
                View all notifications
              </Link>
            </div>
          )}
        </div>

        <div className="mx-1 hidden h-8 w-px bg-line sm:block" />

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => {
              setShowMenu((open) => !open)
              setShowNotifications(false)
            }}
            className="flex items-center gap-2 rounded-xl px-1.5 py-1 transition-colors hover:bg-lav-50"
          >
            <Avatar name={user?.name} size="sm" />
            <span className="hidden text-left sm:block">
              <span className="block max-w-[130px] truncate text-[12.5px] font-semibold text-ink-800">
                {user?.name}
              </span>
              <span className="block text-[10.5px] text-ink-400">{ROLE_META[user?.role]?.label}</span>
            </span>
            <ChevronDown size={14} className="hidden text-ink-400 sm:block" />
          </button>

          {showMenu && (
            <div className="pop-in absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-line bg-white shadow-[0_30px_60px_-30px_rgba(15,23,42,0.5)]">
              <div className="border-b border-line px-4 py-3">
                <p className="truncate text-[13px] font-semibold text-ink-800">{user?.name}</p>
                <p className="truncate text-[11px] text-ink-400">{user?.email}</p>
              </div>
              <Link
                to="/settings"
                onClick={() => setShowMenu(false)}
                className="flex items-center gap-2 px-4 py-2.5 text-[12.5px] text-ink-600 hover:bg-lav-50"
              >
                <UserRound size={15} /> My profile
              </Link>
              <Link
                to="/settings"
                onClick={() => setShowMenu(false)}
                className="flex items-center gap-2 px-4 py-2.5 text-[12.5px] text-ink-600 hover:bg-lav-50"
              >
                <Settings size={15} /> Settings
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 border-t border-line px-4 py-2.5 text-[12.5px] font-medium text-rose-600 hover:bg-rose-50"
              >
                <LogOut size={15} /> Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
