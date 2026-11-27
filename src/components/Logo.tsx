// The Gladius mark: four G-shaped curls in a pinwheel around a small square. Redrawn from the label;
// replace with the original vector artwork when it is available.
function Emblem({ transform }: { transform: string }) {
  const curl = 'M -4.5 -10.8 L -4.5 -14.2 A 6.7 6.7 0 1 1 4 -4'
  return (
    <g className="logo-emblem" transform={transform} stroke="currentColor">
      <path d="M -4 -4 H 4 V 4 H -4 Z" />
      <path d={curl} />
      <path d={curl} transform="rotate(90)" />
      <path d={curl} transform="rotate(180)" />
      <path d={curl} transform="rotate(270)" />
    </g>
  )
}

export function LogoRow({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 312 60" role="img" aria-label="Gladius">
      <Emblem transform="translate(30 30) scale(1.55)" />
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
      <Emblem transform="translate(120 66) scale(1.15)" />
      <text x="124" y="118" textAnchor="middle" fontFamily="Cinzel, Georgia, serif" fontSize="30" letterSpacing="8" fill="currentColor">
        GLADIUS
      </text>
      <text x="121.5" y="138" textAnchor="middle" fontFamily="Cinzel, Georgia, serif" fontSize="8" letterSpacing="3" fill="currentColor">
        SINCE 2025
      </text>
    </svg>
  )
}
