// Illustration of the Gladius bottle a size is refilled into, with the fragrance name on its label.
// Also used as the picture of a product that has no photo yet.
type Shape = { w: number; h: number; r: number; nw: number; nh: number; cw: number; ch: number; cap: string; label: [number, number] }

const SHAPES: Record<'spray10' | 'spray20' | 'round' | 'square', Shape> = {
  spray10: { w: 38, h: 150, r: 4, nw: 14, nh: 6, cw: 30, ch: 46, cap: '#B8925A', label: [30, 62] },
  spray20: { w: 40, h: 182, r: 4, nw: 14, nh: 6, cw: 32, ch: 50, cap: '#B8925A', label: [32, 74] },
  round: { w: 98, h: 122, r: 16, nw: 22, nh: 8, cw: 46, ch: 62, cap: '#C29B62', label: [64, 66] },
  square: { w: 118, h: 122, r: 6, nw: 26, nh: 8, cw: 86, ch: 72, cap: '#6E5039', label: [78, 80] },
}

function shapeFor(ml: number) {
  if (ml <= 10) return SHAPES.spray10
  if (ml <= 20) return SHAPES.spray20
  if (ml <= 30) return SHAPES.round
  return SHAPES.square
}

export function RefillBottle({ ml = 30, title = '', className = '' }: { ml?: number; title?: string; className?: string }) {
  const s = shapeFor(ml)
  const base = 262
  const by = base - s.h
  const bx = 100 - s.w / 2
  const ny = by - s.nh + 1
  const cy = ny - s.ch + 1
  const cx = 100 - s.cw / 2
  const ly = by + s.h * 0.1
  const [tw, th] = s.label
  const tx = 100 - tw / 2
  const ty = by + (s.h - th) / 2 + 4
  const nameSize = Math.max(tw * 0.15, 4.4)
  const nameLength = Math.max(1, Math.min(title.length * nameSize * 0.42, tw - 7))

  return (
    <svg className={className} viewBox="0 0 200 280" aria-hidden="true">
      <ellipse cx="100" cy="265" rx={s.w * 0.62} ry="5" fill="#1E1B18" opacity="0.13" />
      <rect x={100 - s.nw / 2} y={ny} width={s.nw} height={s.nh} fill="#E2D9C6" />
      <rect x={cx} y={cy} width={s.cw} height={s.ch} rx="2" fill={s.cap} />
      <rect x={cx + Math.max(3, s.cw * 0.12)} y={cy} width={Math.max(2, s.cw * 0.08)} height={s.ch} fill="#FFFFFF" opacity="0.22" />
      <rect x={bx} y={by} width={s.w} height={s.h} rx={s.r} fill="#FFFFFF" opacity="0.5" />
      <rect x={bx} y={by} width={s.w} height={s.h} rx={s.r} fill="#EFE6CF" opacity="0.3" />
      <rect x={bx + 5} y={ly} width={s.w - 10} height={base - 5 - ly} rx={Math.max(s.r - 4, 2)} fill="#E3CF93" opacity="0.88" />
      <rect x={bx + Math.max(6, s.r * 0.5)} y={by + 12} width={s.w < 50 ? 3 : 5} height={s.h - 34} rx="2" fill="#FFFFFF" opacity="0.42" />
      <rect x={tx} y={ty} width={tw} height={th} fill="#F7F2EA" opacity="0.97" />
      <rect x={tx + 2.5} y={ty + 2.5} width={tw - 5} height={th - 5} fill="none" stroke="#8A6A52" strokeWidth="0.7" />
      <g className="logo-emblem" stroke="#6B4A36" transform={`translate(100 ${(ty + th * 0.24).toFixed(1)}) scale(${(tw / 150).toFixed(3)})`}>
        <path d="M -4 -4 H 4 V 4 H -4 Z" />
        {[0, 90, 180, 270].map((angle) => (
          <path key={angle} d="M -4.5 -10.8 L -4.5 -14.2 A 6.7 6.7 0 1 1 4 -4" transform={`rotate(${angle})`} />
        ))}
      </g>
      <text x="100" y={ty + th * 0.56} textAnchor="middle" fontFamily="Cinzel, Georgia, serif" fontSize={tw * 0.135} letterSpacing={tw * 0.028} fill="#2A211B">
        GLADIUS
      </text>
      {title && (
        <text x="100" y={ty + th * 0.77} textAnchor="middle" fontFamily="'EB Garamond', Georgia, serif" fontStyle="italic" fontSize={nameSize} textLength={nameLength} lengthAdjust="spacingAndGlyphs" fill="#6B4A36">
          {title}
        </text>
      )}
    </svg>
  )
}
