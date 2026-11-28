// The Gladius mark: four gold G's in a pinwheel. The original artwork with its white background removed
// (public/logo-mark.webp), so it sits on any of the site's light grounds. The wordmark stays live text.
function Emblem({ cx, cy, size }: { cx: number; cy: number; size: number }) {
  return <image href="/logo-mark.webp" x={cx - size / 2} y={cy - size / 2} width={size} height={size} />
}

export function LogoRow({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 312 60" role="img" aria-label="Gladius">
      <Emblem cx={30} cy={30} size={56} />
      <text x="72" y="42" fontFamily="Cinzel, Georgia, serif" fontSize="33" letterSpacing="8.5" fill="currentColor">
        GLADIUS
      </text>
    </svg>
  )
}

export function LogoStack({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 240 150" role="img" aria-label="Gladius — Fragrance, since 2025">
      <defs>
        <path id="logo-arc" d="M 64 48 A 64 64 0 0 1 176 48" />
      </defs>
      <text fontFamily="Cinzel, Georgia, serif" fontSize="9" letterSpacing="3.2" fill="currentColor">
        <textPath href="#logo-arc" startOffset="50%" textAnchor="middle">
          FRAGRANCE
        </textPath>
      </text>
      <Emblem cx={120} cy={66} size={46} />
      <text x="124" y="118" textAnchor="middle" fontFamily="Cinzel, Georgia, serif" fontSize="30" letterSpacing="8" fill="currentColor">
        GLADIUS
      </text>
      <text x="121.5" y="138" textAnchor="middle" fontFamily="Cinzel, Georgia, serif" fontSize="8" letterSpacing="3" fill="currentColor">
        SINCE 2025
      </text>
    </svg>
  )
}
