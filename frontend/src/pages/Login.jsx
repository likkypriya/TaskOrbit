import { useEffect, useState } from 'react'
import {
  ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, ShieldCheck, Sparkles, UsersRound,
} from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import BrandLogo from '../components/ui/BrandLogo'
import LandingBackdrop from '../components/ui/LandingBackdrop'
import { Spinner } from '../components/ui/Feedback'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'
import { useToast } from '../context/ToastContext'
import { ROLE_META } from '../lib/format'

const DEMO_ACCOUNTS = [
  { role: 'admin', email: 'admin@tms.dev', password: 'Admin@123', name: 'Aarthi Menon' },
  { role: 'manager', email: 'manager@tms.dev', password: 'Manager@123', name: 'Kavya Reddy' },
  { role: 'project_lead', email: 'rohit@tms.dev', password: 'Manager@123', name: 'Rohit Sharma' },
  { role: 'team_member', email: 'aditya@tms.dev', password: 'Member@123', name: 'Aditya Rao' },
]

const HIGHLIGHTS = [
  { icon: ShieldCheck, text: 'Role-based access for admins, managers, team leads and members' },
  { icon: Sparkles, text: 'Live project health, task flow and deadline tracking' },
  { icon: UsersRound, text: 'Teams, comments and files in one shared workspace' },
]

export default function Login() {
  const { login, user, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()

  const [form, setForm] = useState({ email: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (user) navigate('/dashboard', { replace: true })
  }, [user, navigate])

  useEffect(() => {
    // While the visitor types: wake the API and download the dashboard's code,
    // so submitting only waits for the sign-in request itself.
    api.get('/health').catch(() => {})
    import('../pages/Dashboard').catch(() => {})
  }, [])

  const submit = async (event) => {
    event.preventDefault()
    if (!form.email.trim() || !form.password) {
      setError('Enter your email address and password to continue.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const signedIn = await login(form.email.trim(), form.password)
      toast.success(`Welcome back, ${signedIn.name.split(' ')[0]}.`)
      navigate(location.state?.from || '/dashboard', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const useDemo = (account) => {
    setForm({ email: account.email, password: account.password })
    setError('')
  }

  return (
    <div className="relative isolate min-h-[100dvh] overflow-hidden bg-ink-950">
      <LandingBackdrop />

      <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-[1560px] flex-col lg:grid lg:grid-cols-[1.06fr_1fr] lg:items-center lg:gap-8 lg:px-10 xl:gap-14 xl:px-16">
        {/* Brand panel */}
        <section className="flex flex-col px-5 pt-8 sm:px-8 sm:pt-10 lg:py-14 lg:pl-0">
          <div className="landing-reveal flex items-center gap-3.5">
            <BrandLogo size="lg" animated={true} />
            <div>
              <div className="flex items-center gap-2">
                <p className="text-[18px] font-black tracking-tight text-white">TaskOrbit</p>
                <span className="rounded-full bg-brand-400/20 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-brand-300 ring-1 ring-inset ring-brand-400/30">
                  PRO
                </span>
              </div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-brand-200/70">
                Task Management System
              </p>
            </div>
          </div>

          <div className="landing-reveal mt-9 max-w-xl lg:my-auto" style={{ animationDelay: '80ms' }}>
            <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1 text-[11px] font-semibold text-brand-100 backdrop-blur-md">
              <Sparkles size={12} /> Smart task &amp; project management
            </p>

            <h1 className="text-[31px] font-extrabold leading-[1.12] tracking-tight text-white sm:text-[36px] xl:text-[44px]">
              Plan the work.
              <br />
              <span className="bg-gradient-to-r from-brand-200 via-violet-200 to-sky-200 bg-clip-text text-transparent">
                Ship the promise.
              </span>
            </h1>

            <p className="mt-3 text-[15px] font-medium leading-relaxed text-brand-100/90 sm:text-[16px]">
              Every task, team and deadline — moving in the same orbit.
            </p>
            <p className="mt-2.5 max-w-md text-[13px] leading-relaxed text-brand-100/60">
              One workspace for projects, tasks, teams and deadlines, with the reporting
              leadership needs to see progress before it slips.
            </p>

            <ul className="mt-7 space-y-2.5">
              {HIGHLIGHTS.map(({ icon: Icon, text }) => (
                <li
                  key={text}
                  className="group flex items-start gap-3 text-[12.5px] text-brand-100/75 transition-colors duration-200 hover:text-brand-100"
                >
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.08] text-brand-200 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-brand-300/40 group-hover:bg-brand-400/20 group-hover:text-white">
                    <Icon size={14} />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          </div>

          <div
            className="landing-reveal mt-9 grid grid-cols-3 gap-2.5 sm:gap-3 lg:mt-10"
            style={{ animationDelay: '160ms' }}
          >
            {[
              { value: '6', label: 'Active projects' },
              { value: '34', label: 'Tracked tasks' },
              { value: '12', label: 'Team members' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2.5 backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.09] sm:px-3.5 sm:py-3"
              >
                <p className="text-[19px] font-extrabold leading-none text-white sm:text-[21px]">{item.value}</p>
                <p className="mt-1 text-[10px] uppercase tracking-[0.07em] text-brand-200/60">{item.label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Sign-in panel */}
        <section className="flex flex-1 items-center justify-center px-4 pb-10 pt-8 sm:px-8 lg:py-14">
          <div className="relative w-full max-w-[430px]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-4 rounded-[36px] bg-gradient-to-br from-brand-500/25 via-violet-500/15 to-sky-500/15 blur-2xl"
            />

            <div className="landing-card relative rounded-[26px] p-4 sm:p-5">
              <div className="landing-reveal">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-300">Sign in</p>
                <h2 className="mt-1 text-[24px] font-extrabold leading-tight tracking-tight text-white">
                  Welcome back
                </h2>
                <p className="mt-1 text-[12.5px] text-brand-50/75">
                  Use your workspace credentials to reach your dashboard.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-xl border border-rose-300/30 bg-rose-500/15 px-3 py-2 text-[12.5px] font-medium text-rose-100"
                >
                  <Lock size={14} className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={submit} className="mt-3 space-y-2.5">
                <div>
                  <label htmlFor="email" className="label text-brand-100">Email address</label>
                  <div className="relative">
                    <Mail size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-200/75" />
                    <input
                      id="email"
                      type="email"
                      autoComplete="email"
                      value={form.email}
                      onChange={(event) => setForm({ ...form, email: event.target.value })}
                      placeholder="you@company.com"
                      className="field landing-field pl-9"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="password" className="label text-brand-100">Password</label>
                  <div className="relative">
                    <Lock size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-200/75" />
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={form.password}
                      onChange={(event) => setForm({ ...form, password: event.target.value })}
                      placeholder="Enter your password"
                      className="field landing-field pl-9 pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-brand-200/70 transition-colors hover:bg-white/10 hover:text-white"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <button type="submit" className="btn-primary w-full !py-2.5" disabled={busy || loading}>
                  {busy ? (
                    <>
                      <Spinner size={15} /> Signing in…
                    </>
                  ) : (
                    <>
                      Sign in to workspace <ArrowRight size={15} />
                    </>
                  )}
                </button>
              </form>

              <p className="mt-3 text-center text-[12.5px] text-brand-100/60">
                New here?{' '}
                <Link
                  to="/signup"
                  className="font-semibold text-brand-200 underline-offset-4 transition-colors hover:text-white hover:underline"
                >
                  Create an account
                </Link>
              </p>

              <div className="mt-3 rounded-2xl border border-white/10 bg-ink-950/25 p-2 backdrop-blur-sm">
                <p className="mb-1 text-[10.5px] font-bold uppercase tracking-[0.12em] text-brand-100/70">
                  Demo accounts
                </p>
                <div className="space-y-1">
                  {DEMO_ACCOUNTS.map((account) => (
                    <button
                      key={account.role}
                      type="button"
                      onClick={() => useDemo(account)}
                      className="group flex w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-ink-950/30 px-2.5 py-1 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-300/50 hover:bg-ink-950/45"
                    >
                      <span className="min-w-0">
                        <span className="block text-[12px] font-semibold text-white">
                          {ROLE_META[account.role].label}
                        </span>
                        <span className="block truncate text-[10.5px] text-brand-100/55">
                          {account.email} · {account.password}
                        </span>
                      </span>
                      <CheckCircle2
                        size={15}
                        className="shrink-0 text-brand-300 transition-all duration-200 group-hover:scale-110 group-hover:text-white"
                      />
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-[10.5px] leading-relaxed text-brand-100/50">
                  Click an account to fill the form, then sign in.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
