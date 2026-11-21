export function BrandLogoSvg({ size = 24, animated = true, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${className}`}
      aria-label="TaskOrbit Logo Mark"
    >
      <defs>
        {/* Core & Star Gradient */}
        <linearGradient id="tms-core-grad" x1="12" y1="12" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="35%" stopColor="#c7d2fe" />
          <stop offset="70%" stopColor="#818cf8" />
          <stop offset="100%" stopColor="#4f46e5" />
        </linearGradient>

        {/* Primary Orbital Trail (Sky Cyan -> Indigo -> Violet) */}
        <linearGradient id="tms-orbit-grad-1" x1="4" y1="10" x2="36" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="35%" stopColor="#818cf8" />
          <stop offset="75%" stopColor="#a855f7" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.2" />
        </linearGradient>

        {/* Counter Orbit Trail (Rose -> Violet -> Cyan) */}
        <linearGradient id="tms-orbit-grad-2" x1="36" y1="10" x2="4" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f43f5e" />
          <stop offset="30%" stopColor="#c084fc" />
          <stop offset="75%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.1" />
        </linearGradient>

        {/* Radial Ambient Core Glow */}
        <radialGradient id="tms-ambient-glow" cx="20" cy="20" r="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#818cf8" stopOpacity="0.45" />
          <stop offset="60%" stopColor="#6366f1" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#4f46e5" stopOpacity="0" />
        </radialGradient>

        {/* Bloom Glow Filter */}
        <filter id="tms-glow-filter" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="1.2" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      {/* Ambient Celestial Glow */}
      <circle cx="20" cy="20" r="14" fill="url(#tms-ambient-glow)" />

      {/* Delicate Outer Alignment Ring */}
      <circle
        cx="20"
        cy="20"
        r="17"
        stroke="rgba(255, 255, 255, 0.16)"
        strokeWidth="0.75"
        strokeDasharray="2 4"
      />

      {/* Orbit 1: Primary Elliptical Trajectory + Cyan Satellite Beacon */}
      <g className={animated ? 'animate-orbit-spin' : ''}>
        <ellipse
          cx="20"
          cy="20"
          rx="14"
          ry="6.2"
          transform="rotate(-28 20 20)"
          fill="none"
          stroke="url(#tms-orbit-grad-1)"
          strokeWidth="1.6"
          strokeDasharray="48 10 12 8"
          strokeLinecap="round"
        />
        {/* Active Satellite Beacon (Cyan + White Core) */}
        <g transform="rotate(-28 20 20)">
          <circle cx="34" cy="20" r="2.8" fill="#38bdf8" opacity="0.3" filter="url(#tms-glow-filter)" />
          <circle cx="34" cy="20" r="1.9" fill="#38bdf8" />
          <circle cx="34" cy="20" r="0.9" fill="#ffffff" />
          {/* Milestone Node */}
          <circle cx="6" cy="20" r="1.4" fill="#fbbf24" />
        </g>
      </g>

      {/* Orbit 2: Secondary Counter-Trajectory + Emerald Velocity Node */}
      <g className={animated ? 'animate-orbit-spin-reverse' : ''}>
        <ellipse
          cx="20"
          cy="20"
          rx="12.8"
          ry="5.4"
          transform="rotate(46 20 20)"
          fill="none"
          stroke="url(#tms-orbit-grad-2)"
          strokeWidth="1.3"
          strokeDasharray="30 8 16 8"
          strokeLinecap="round"
          opacity="0.85"
        />
        {/* Progress Satellite Node (Emerald) */}
        <g transform="rotate(46 20 20)">
          <circle cx="20" cy="14.6" r="2.4" fill="#34d399" opacity="0.35" filter="url(#tms-glow-filter)" />
          <circle cx="20" cy="14.6" r="1.5" fill="#34d399" />
          <circle cx="20" cy="14.6" r="0.7" fill="#ffffff" />
        </g>
      </g>

      {/* Central Quantum Nexus Star (Breathing Pulse) */}
      <g className={animated ? 'animate-orbit-pulse' : ''}>
        {/* 4-point Diamond Star */}
        <path
          d="M20 11.5L22.2 17.5L28.5 20L22.2 22.5L20 28.5L17.8 22.5L11.5 20L17.8 17.5Z"
          fill="url(#tms-core-grad)"
          filter="url(#tms-glow-filter)"
        />
        {/* Center Nucleus Sphere */}
        <circle cx="20" cy="20" r="2.4" fill="#ffffff" />
        <circle cx="20" cy="20" r="1.2" fill="#c7d2fe" />
      </g>

      {/* Subtle Cardinal Reticle Dots */}
      <circle cx="20" cy="3.5" r="0.75" fill="rgba(255,255,255,0.4)" />
      <circle cx="20" cy="36.5" r="0.75" fill="rgba(255,255,255,0.4)" />
      <circle cx="3.5" cy="20" r="0.75" fill="rgba(255,255,255,0.4)" />
      <circle cx="36.5" cy="20" r="0.75" fill="rgba(255,255,255,0.4)" />
    </svg>
  )
}

const SIZE_VARIANTS = {
  xs: {
    box: 'h-7 w-7 rounded-lg',
    svg: 18,
  },
  sm: {
    box: 'h-8 w-8 rounded-xl',
    svg: 20,
  },
  md: {
    box: 'h-10 w-10 rounded-2xl',
    svg: 24,
  },
  lg: {
    box: 'h-12 w-12 rounded-2xl',
    svg: 28,
  },
  xl: {
    box: 'h-16 w-16 rounded-3xl',
    svg: 38,
  },
}

export default function BrandLogo({
  size = 'md',
  animated = true,
  variant = 'badge',
  className = '',
}) {
  const config = SIZE_VARIANTS[size] || SIZE_VARIANTS.md

  if (variant === 'plain') {
    return <BrandLogoSvg size={config.svg} animated={animated} className={className} />
  }

  return (
    <div
      className={`group relative shrink-0 transition-transform duration-200 hover:scale-[1.05] ${className}`}
    >
      {/* Dynamic Ambient Aura Glow */}
      <div className="absolute -inset-1 rounded-2xl bg-gradient-to-r from-brand-500/40 via-violet-500/35 to-sky-500/35 blur-md opacity-70 transition-opacity duration-300 group-hover:opacity-100 -z-10" />

      {/* Glassmorphic Cyber Badge */}
      <div
        className={`relative grid place-items-center bg-gradient-to-br from-ink-950 via-brand-950 to-ink-900 border border-white/20 shadow-[inset_0_1px_1px_rgba(255,255,255,0.4),0_8px_20px_-6px_rgba(79,70,229,0.7)] overflow-hidden ${config.box}`}
      >
        {/* Specular Diagonal Light Flare */}
        <div className="pointer-events-none absolute -left-4 -top-4 h-12 w-12 rounded-full bg-white/15 blur-sm" />

        {/* Inner Gradient Tint */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-brand-500/20 via-transparent to-violet-600/25" />

        {/* The Innovative Vector Icon */}
        <BrandLogoSvg size={config.svg} animated={animated} className="relative z-10" />
      </div>
    </div>
  )
}
