/**
 * Shared immersive backdrop for the signed-out pages (login + sign-up).
 * Fixed behind the content: layered gradient, drifting orbs, glass shards,
 * twinkling starfield, masked grid and the centred orbit mark.
 */
const STARS = [
  { top: '8%', left: '12%', size: 6, duration: 8, delay: 0 },
  { top: '14%', left: '38%', size: 4, duration: 9.5, delay: -1.5 },
  { top: '9%', left: '72%', size: 7, duration: 7, delay: -3 },
  { top: '20%', left: '88%', size: 5, duration: 10, delay: -4.5 },
  { top: '27%', left: '22%', size: 5, duration: 8.5, delay: -2 },
  { top: '31%', left: '58%', size: 7, duration: 7.5, delay: -5 },
  { top: '38%', left: '80%', size: 4, duration: 11, delay: -1 },
  { top: '44%', left: '8%', size: 6, duration: 9, delay: -3.5 },
  { top: '49%', left: '45%', size: 4, duration: 8, delay: -6 },
  { top: '55%', left: '68%', size: 6, duration: 10.5, delay: -2.5 },
  { top: '62%', left: '17%', size: 4, duration: 7.5, delay: -4 },
  { top: '68%', left: '92%', size: 5, duration: 9.5, delay: -0.5 },
  { top: '72%', left: '52%', size: 7, duration: 8, delay: -5.5 },
  { top: '80%', left: '28%', size: 5, duration: 11, delay: -2 },
  { top: '86%', left: '74%', size: 4, duration: 9, delay: -3 },
  { top: '91%', left: '42%', size: 6, duration: 8.5, delay: -6.5 },
]

export default function LandingBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[linear-gradient(155deg,#070d18_0%,#0b1220_40%,#121c31_72%,#312e81_130%)]" />

      <div className="landing-orb landing-orb-a" />
      <div className="landing-orb landing-orb-b" />
      <div className="landing-orb landing-orb-c" />

      {/* Floating glass tiles and rings for layered depth */}
      <div className="landing-shard landing-shard-1" />
      <div className="landing-shard landing-shard-2" />
      <div className="landing-shard landing-shard-3" />
      <div className="landing-shard landing-shard-4" />
      <div className="landing-shard landing-shard-5" />

      {/* Starfield */}
      {STARS.map((star, index) => (
        <span
          key={index}
          className="landing-spark"
          style={{
            top: star.top,
            left: star.left,
            width: star.size,
            height: star.size,
            animationDuration: `${star.duration}s`,
            animationDelay: `${star.delay}s`,
          }}
        />
      ))}

      <div className="landing-grid absolute inset-0" />

      <svg
        className="landing-ring absolute left-1/2 top-1/2 h-[620px] w-[620px] opacity-[0.14] sm:h-[740px] sm:w-[740px] lg:h-[880px] lg:w-[880px]"
        viewBox="0 0 520 520"
        fill="none"
      >
        <defs>
          <radialGradient id="landing-orbit-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#c7d0fe" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#818cf8" stopOpacity="0" />
          </radialGradient>
        </defs>

        <circle cx="260" cy="260" r="240" stroke="white" strokeWidth="1" opacity="0.5" />
        <circle cx="260" cy="260" r="132" stroke="white" strokeWidth="1" opacity="0.7" />

        <g className="landing-orbit-layer">
          <circle cx="260" cy="260" r="186" stroke="white" strokeWidth="1" strokeDasharray="3 10" opacity="0.85" />
          <circle cx="260" cy="20" r="7" fill="#a5b1fc" />
          <circle cx="446" cy="260" r="5" fill="#c4b5fd" />
        </g>

        <g className="landing-orbit-layer landing-orbit-layer-reverse">
          <circle cx="260" cy="260" r="74" stroke="white" strokeWidth="1" strokeDasharray="2 8" opacity="0.75" />
          <circle cx="140" cy="380" r="4" fill="#93c5fd" />
          <circle cx="380" cy="140" r="3" fill="#e0e6ff" />
        </g>

        <circle className="landing-orbit-core" cx="260" cy="260" r="92" fill="url(#landing-orbit-glow)" />
      </svg>

      <div className="absolute inset-0 bg-[radial-gradient(115%_85%_at_50%_-15%,transparent_35%,rgba(7,13,24,0.82)_100%)]" />
    </div>
  )
}
