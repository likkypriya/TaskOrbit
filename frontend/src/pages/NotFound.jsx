import { Link } from 'react-router-dom'
import BrandLogo from '../components/ui/BrandLogo'

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <BrandLogo size="xl" animated={true} />
      <p className="mt-4 text-[13px] font-bold uppercase tracking-[0.14em] text-brand-600">404</p>
      <h1 className="mt-1 text-[24px] font-extrabold text-ink-900">This page drifted out of orbit</h1>
      <p className="mt-1.5 max-w-sm text-[13px] text-ink-400">
        The page you are looking for does not exist or you do not have access to it.
      </p>
      <Link to="/dashboard" className="btn-primary mt-5">Back to dashboard</Link>
    </div>
  )
}
