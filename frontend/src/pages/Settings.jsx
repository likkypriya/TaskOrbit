import { useEffect, useState } from 'react'
import { KeyRound, Save, Settings as SettingsIcon, ShieldCheck } from 'lucide-react'

import Avatar from '../components/ui/Avatar'
import Field from '../components/ui/Field'
import { Spinner } from '../components/ui/Feedback'
import PageHeader from '../components/ui/PageHeader'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { formatDate, ROLE_META } from '../lib/format'
import { api } from '../services/api'

export default function Settings() {
  const { user, loadUser } = useAuth()
  const toast = useToast()
  const [profile, setProfile] = useState({ name: '', email: '', job_title: '', phone: '' })
  const [errors, setErrors] = useState({})
  const [savingProfile, setSavingProfile] = useState(false)

  const [passwords, setPasswords] = useState({ current_password: '', new_password: '', confirm: '' })
  const [passwordErrors, setPasswordErrors] = useState({})
  const [savingPassword, setSavingPassword] = useState(false)

  useEffect(() => {
    if (user) {
      setProfile({
        name: user.name || '',
        email: user.email || '',
        job_title: user.job_title || '',
        phone: user.phone || '',
      })
    }
  }, [user])

  const saveProfile = async (event) => {
    event.preventDefault()
    const next = {}
    if (!profile.name.trim()) next.name = 'Your name is required.'
    if (!profile.email.trim()) next.email = 'An email address is required.'
    setErrors(next)
    if (Object.keys(next).length) return

    setSavingProfile(true)
    try {
      const response = await api.put('/auth/profile', profile)
      toast.success(response.message || 'Profile updated.')
      await loadUser()
      setErrors({})
    } catch (error) {
      setErrors(error.details || {})
      toast.error(error.message)
    } finally {
      setSavingProfile(false)
    }
  }

  const savePassword = async (event) => {
    event.preventDefault()
    const next = {}
    if (!passwords.current_password) next.current_password = 'Enter your current password.'
    if (passwords.new_password.length < 8) next.new_password = 'Use at least 8 characters.'
    if (passwords.new_password !== passwords.confirm) next.confirm = 'Passwords do not match.'
    setPasswordErrors(next)
    if (Object.keys(next).length) return

    setSavingPassword(true)
    try {
      const response = await api.put('/auth/password', {
        current_password: passwords.current_password,
        new_password: passwords.new_password,
      })
      toast.success(response.message || 'Password updated.')
      setPasswords({ current_password: '', new_password: '', confirm: '' })
      setPasswordErrors({})
    } catch (error) {
      setPasswordErrors(error.details || {})
      toast.error(error.message)
    } finally {
      setSavingPassword(false)
    }
  }

  return (
    <div className="fade-in">
      <PageHeader
        icon={SettingsIcon}
        title="Settings"
        subtitle="Manage your profile, password and account details."
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <section className="card p-5">
            <div className="mb-4">
              <h2 className="section-title">Profile</h2>
              <p className="mt-0.5 text-[11.5px] text-ink-400">This is how your name appears across the workspace.</p>
            </div>
            <form onSubmit={saveProfile} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full name" error={errors.name} required>
                  <input
                    className="field"
                    value={profile.name}
                    onChange={(event) => setProfile({ ...profile, name: event.target.value })}
                    required
                  />
                </Field>
                <Field label="Email address" error={errors.email} required>
                  <input
                    type="email"
                    className="field"
                    value={profile.email}
                    onChange={(event) => setProfile({ ...profile, email: event.target.value })}
                    required
                  />
                </Field>
                <Field label="Job title" error={errors.job_title}>
                  <input
                    className="field"
                    value={profile.job_title}
                    onChange={(event) => setProfile({ ...profile, job_title: event.target.value })}
                    placeholder="e.g. Product Designer"
                  />
                </Field>
                <Field label="Phone" error={errors.phone}>
                  <input
                    className="field"
                    value={profile.phone}
                    onChange={(event) => setProfile({ ...profile, phone: event.target.value })}
                    placeholder="Optional"
                  />
                </Field>
              </div>
              <div className="flex justify-end">
                <button type="submit" className="btn-primary" disabled={savingProfile}>
                  {savingProfile ? <Spinner size={14} /> : <Save size={14} />} Save profile
                </button>
              </div>
            </form>
          </section>

          <section className="card p-5">
            <div className="mb-4">
              <h2 className="section-title">Password</h2>
              <p className="mt-0.5 text-[11.5px] text-ink-400">Use at least 8 characters. You stay signed in after changing it.</p>
            </div>
            <form onSubmit={savePassword} className="space-y-4">
              <Field label="Current password" error={passwordErrors.current_password} required>
                <input
                  type="password"
                  className="field"
                  value={passwords.current_password}
                  onChange={(event) => setPasswords({ ...passwords, current_password: event.target.value })}
                  autoComplete="current-password"
                  required
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="New password" error={passwordErrors.new_password} required>
                  <input
                    type="password"
                    className="field"
                    value={passwords.new_password}
                    onChange={(event) => setPasswords({ ...passwords, new_password: event.target.value })}
                    autoComplete="new-password"
                    required
                  />
                </Field>
                <Field label="Confirm new password" error={passwordErrors.confirm} required>
                  <input
                    type="password"
                    className="field"
                    value={passwords.confirm}
                    onChange={(event) => setPasswords({ ...passwords, confirm: event.target.value })}
                    autoComplete="new-password"
                    required
                  />
                </Field>
              </div>
              <div className="flex justify-end">
                <button type="submit" className="btn-primary" disabled={savingPassword}>
                  {savingPassword ? <Spinner size={14} /> : <KeyRound size={14} />} Update password
                </button>
              </div>
            </form>
          </section>
        </div>

        <aside className="space-y-4">
          <section className="card p-5 text-center">
            <Avatar name={user?.name} size="xl" className="mx-auto" />
            <p className="mt-3 text-[14px] font-bold text-ink-900">{user?.name}</p>
            <p className="text-[11.5px] text-ink-400">{user?.email}</p>
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-[11px] font-semibold text-brand-700">
              <ShieldCheck size={12} /> {ROLE_META[user?.role]?.label}
            </div>
            <dl className="mt-4 space-y-2 border-t border-line pt-3 text-left text-[11.5px]">
              <div className="flex justify-between">
                <dt className="text-ink-400">Account status</dt>
                <dd className="font-semibold capitalize text-emerald-600">{user?.account_status}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-400">Member since</dt>
                <dd className="font-semibold text-ink-700">{formatDate(user?.created_at)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-400">Unread alerts</dt>
                <dd className="font-semibold text-ink-700">{user?.unread_notifications ?? 0}</dd>
              </div>
            </dl>
          </section>

          <section className="card p-5">
            <h2 className="section-title">About TaskOrbit</h2>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-400">
              TaskOrbit is a full-stack task management platform: React + Vite on the front,
              Flask REST APIs in the middle and MySQL for durable storage.
            </p>
            <ul className="mt-3 space-y-1.5 text-[11.5px] text-ink-500">
              <li>· Role-based dashboards and permissions</li>
              <li>· Projects, tasks, teams and deadlines</li>
              <li>· Comments, attachments and activity history</li>
              <li>· Reports with CSV export</li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  )
}
