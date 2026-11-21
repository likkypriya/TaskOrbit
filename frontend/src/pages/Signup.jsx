import { useEffect, useState } from 'react'
import {
  ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck, UserPlus, UserRound,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import BrandLogo from '../components/ui/BrandLogo'
import LandingBackdrop from '../components/ui/LandingBackdrop'
import { Spinner } from '../components/ui/Feedback'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

const EMPTY = { name: '', email: '', password: '', confirm: '' }

export default function Signup() {
  const { register, user, loading } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()

  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (user) navigate('/dashboard', { replace: true })
  }, [user, navigate])

  const update = (key) => (event) => setForm({ ...form, [key]: event.target.value })

  const submit = async (event) => {
    event.preventDefault()
    const next = {}
    if (!form.name.trim()) next.name = 'Enter your full name.'
    if (!form.email.trim()) next.email = 'Enter your email address.'
    if (form.password.length < 8) next.password = 'Use at least 8 characters.'
    if (form.confirm !== form.password) next.confirm = 'Passwords do not match.'
    setErrors(next)
    setError('')
    if (Object.keys(next).length) return

    setBusy(true)
    try {
      const created = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      })
      toast.success(`Welcome, ${created.name.split(' ')[0]}! Your account is ready.`)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(err.message)
      if (err.details) setErrors(err.details)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative isolate flex min-h-[100dvh] items-center justify-center overflow-hidden bg-ink-950 px-4 py-10 sm:px-5">
      <LandingBackdrop />

      <div className="relative w-full max-w-[430px]">
        <div className="mb-5 flex items-center gap-3">
          <BrandLogo size="md" animated={true} />
          <div>
            <p className="text-[16px] font-black tracking-tight text-white">TaskOrbit</p>
            <p className="text-[10px] uppercase tracking-[0.16em] text-brand-200/70">Task Management</p>
          </div>
        </div>

        <div className="landing-card relative rounded-[26px] p-4 sm:p-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-300">
            Create account
          </p>
          <h1 className="mt-1 text-[23px] font-extrabold leading-tight tracking-tight text-white">
            Join your class workspace
          </h1>
          <p className="mt-1 text-[12.5px] text-brand-50/75">
            Sign up with your college email to see your tasks, deadlines and team.
          </p>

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
              <label htmlFor="name" className="label text-brand-100">Full name</label>
              <div className="relative">
                <UserRound size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-200/75" />
                <input
                  id="name"
                  type="text"
                  autoComplete="name"
                  value={form.name}
                  onChange={update('name')}
                  placeholder="Aditya Rao"
                  className="field landing-field pl-9"
                  required
                />
              </div>
              {errors.name && <p className="mt-1 text-[11px] font-medium text-rose-200">{errors.name}</p>}
            </div>

            <div>
              <label htmlFor="email" className="label text-brand-100">Email address</label>
              <div className="relative">
                <Mail size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-200/75" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={update('email')}
                  placeholder="you@college.edu"
                  className="field landing-field pl-9"
                  required
                />
              </div>
              {errors.email && <p className="mt-1 text-[11px] font-medium text-rose-200">{errors.email}</p>}
            </div>

            <div>
              <label htmlFor="password" className="label text-brand-100">Password</label>
              <div className="relative">
                <Lock size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-200/75" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={form.password}
                  onChange={update('password')}
                  placeholder="At least 8 characters"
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
              {errors.password && <p className="mt-1 text-[11px] font-medium text-rose-200">{errors.password}</p>}
            </div>

            <div>
              <label htmlFor="confirm" className="label text-brand-100">Confirm password</label>
              <div className="relative">
                <Lock size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-200/75" />
                <input
                  id="confirm"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={form.confirm}
                  onChange={update('confirm')}
                  placeholder="Repeat your password"
                  className="field landing-field pl-9"
                  required
                />
              </div>
              {errors.confirm && <p className="mt-1 text-[11px] font-medium text-rose-200">{errors.confirm}</p>}
            </div>

            <button type="submit" className="btn-primary w-full !py-2.5" disabled={busy || loading}>
              {busy ? (
                <>
                  <Spinner size={15} /> Creating account…
                </>
              ) : (
                <>
                  Create account <UserPlus size={15} />
                </>
              )}
            </button>
          </form>

          <p className="mt-3 flex items-start gap-2 rounded-xl border border-white/10 bg-ink-950/25 px-3 py-2 text-[11px] leading-relaxed text-brand-100/60">
            <ShieldCheck size={13} className="mt-0.5 shrink-0 text-brand-300" />
            New accounts join as a Team Member. An admin can change your role and team later.
          </p>
        </div>

        <p className="mt-4 text-center text-[12.5px] text-brand-100/60">
          Already have an account?{' '}
          <Link to="/login" className="inline-flex items-center gap-1 font-semibold text-brand-200 transition-colors hover:text-white">
            Sign in <ArrowRight size={13} />
          </Link>
        </p>
      </div>
    </div>
  )
}
