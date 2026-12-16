import { formatKg } from '../core/money'

const RANGES = [5, 10, 25, 50, 100, 250, 500, 1000]
const SWEEP = 270 // degrees from zero to full load

const point = (angle: number, radius: number) => {
  const radians = ((angle - 90 - SWEEP / 2) * Math.PI) / 180
  return [120 + radius * Math.cos(radians), 120 + radius * Math.sin(radians)]
}

/** The dial of a market scale. It changes range the way a person would pick a bigger scale. */
export function Scale({ grams, color }: { grams: number; color: string }) {
  const kg = grams / 1000
  const range = RANGES.find((max) => kg <= max) ?? RANGES.at(-1)!
  const angle = (Math.min(kg, range) / range) * SWEEP
  return (
    <svg className="scale" viewBox="0 0 240 240" role="img" aria-label={`Scale showing ${formatKg(grams)} kilograms`}>
      <circle cx="120" cy="120" r="116" className="rim" />
      <circle cx="120" cy="120" r="103" className="face" />
      {Array.from({ length: 51 }, (_, i) => {
        const major = i % 10 === 0
        const at = (i / 50) * SWEEP
        const [x1, y1] = point(at, 97)
        const [x2, y2] = point(at, major ? 82 : i % 5 === 0 ? 87 : 91)
        const [tx, ty] = point(at, 69)
        return (
          <g key={i}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} className={major ? 'major' : 'minor'} />
            {major && <text x={tx} y={ty} dy="0.35em">{(i / 50) * range}</text>}
          </g>
        )
      })}
      <text x="120" y="172" className="reading">{formatKg(grams)}</text>
      <text x="120" y="190" className="unit">kg</text>
      <g className="needle" style={{ transform: `rotate(${angle - SWEEP / 2}deg)` }}>
        <path d="M117 138 119 34h2l2 104z" />
      </g>
      <circle cx="120" cy="120" r="9" style={{ fill: color }} className="hub" />
    </svg>
  )
}
