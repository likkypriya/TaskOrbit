import { avatarGradient, initials } from '../../lib/format'

const SIZES = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-[11px]',
  md: 'h-10 w-10 text-[13px]',
  lg: 'h-12 w-12 text-sm',
  xl: 'h-16 w-16 text-lg',
}

export default function Avatar({ name = '?', size = 'md', className = '', ring = false, title }) {
  return (
    <span
      title={title || name}
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-bold text-white ${avatarGradient(name)} ${SIZES[size]} ${ring ? 'ring-2 ring-white' : ''} ${className}`}
    >
      {initials(name)}
    </span>
  )
}
