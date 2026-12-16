import type { ReactNode } from 'react'

/** One block of material. Solid once a recycler has it, hollow while it waits in storage. The grain is in style.css. */
export function Block({ id, color, stored, sentAt }: { id?: string; color?: string; stored?: boolean; sentAt?: number }) {
  return (
    <i aria-hidden="true" data-material={id} className={`block ${stored ? 'stored' : 'sent'}${sentAt === undefined ? '' : ' leaving'}`}
      style={{ color, ...(sentAt !== undefined && { '--at': `${sentAt}ms` }) } as React.CSSProperties} />
  )
}

const BOTTLE = 'M-9 100q-6 0-6-6V56q0-12 9-18V28H6v10q9 6 9 18v38q0 6-6 6z'
const WINE = 'M-8 100q-5 0-5-5V58q0-10 7-16V14H6v28q7 6 7 16v37q0 5-5 5z'
const can = (x: number, y: number) => (
  <g transform={`translate(${x} ${y})`}>
    <path className="fill" d="M-20 6v36q0 6 20 6t20-6V6z" />
    <path className="light" d="M-20 16q0 6 20 6t20-6v14q0 6-20 6t-20-6z" />
    <ellipse className="light" cy="6" rx="20" ry="5" />
  </g>
)

// Drawn on a 200 by 100 area, standing on its bottom edge.
const GOODS: Record<string, ReactNode> = {
  pet: [48, 88, 128].map((x) => (
    <g key={x} transform={`translate(${x} 0)`}>
      <path className="fill" d={BOTTLE} />
      <path className="light" d="M-15 60h30v18h-30z" />
      <path className="dark" d="M-8 18H8v10H-8z" />
      <path d="M-15 87h30" />
    </g>
  )).concat(
    <g key="lying" transform="translate(146 85) rotate(90) translate(0 -100)"><path className="fill" d="M-9 98q-6 0-6-6V70q0-8 9-12v-4H6v4q9 4 9 12v22q0 6-6 6z" /></g>,
  ),
  cardboard: (
    <>
      <path className="fill" d="M34 46h104v54H34z" /><path className="light" d="M78 46h16v20H78z" /><path d="M34 66h44m16 0h44" />
      <path className="fill" d="M142 62h38v38h-38z" /><path className="light" d="M156 62h10v12h-10z" />
      <path className="fill" d="M52 10h62v36H52z" /><path className="light" d="M77 10h12v14H77z" />
    </>
  ),
  paper: (
    <>
      {[90, 80, 70, 60, 50, 40, 30].map((y, i) => <path key={y} className={i % 3 === 1 ? 'light' : 'fill'} d={`M${38 + ((i * 5) % 8)} ${y}h116v10H${38 + ((i * 5) % 8)}z`} />)}
      <path className="string" d="M74 30v70M122 30v70M74 30q12-16 24-2 12-14 24 2" />
    </>
  ),
  glass: [50, 84, 118, 152].map((x, i) => (
    <g key={x} transform={`translate(${x} 0)`}>
      <path className="fill" d={WINE} />
      <path className="light" d="M-13 64h26v16h-26z" />
      <path className="dark" d={i % 2 ? 'M-6 14H6v7H-6z' : 'M-7 8H7v8H-7z'} />
    </g>
  )),
  cans: <>{can(54, 52)}{can(98, 52)}{can(142, 52)}{can(76, 8)}{can(120, 8)}</>,
  iron: (
    <>
      <path className="fill" d="M22 78h156v6h-5v10h5v6H22v-6h5V84h-5z" />
      <path className="fill" d="M70 30h12l2 8 7 3 7-5 8 8-5 7 3 7 8 2v0l-8 18H64l-12-8v-12l8-2 3-7-5-7 8-8 7 5z" transform="translate(-8 0)" />
      <circle className="light" cx="72" cy="58" r="9" />
      {[128, 154].map((x) => <g key={x}><circle className="fill" cx={x} cy="65" r="13" /><circle className="dark" cx={x} cy="65" r="6" /></g>)}
    </>
  ),
}

const SACK = (
  <>
    <path className="fill" d="M66 100q-18-30 18-62h32q36 32 18 62z" /><path className="fill" d="M84 38q-10-16-14-22 14 6 30 2 16 4 30-2-4 6-14 22z" />
    <path className="string" d="M80 38h40" /><path d="M78 70h44M74 84h52" />
  </>
)

/** The pan of the scale, with the chosen material on it. */
export function Pan({ id, color }: { id: string; color: string }) {
  return (
    <svg className="pan" viewBox="0 0 320 134" aria-hidden="true" style={{ color }}>
      <g transform="translate(60 3)">{GOODS[id] ?? SACK}</g>
      <path className="tray" d="M14 103h292l-8 8q-6 8-18 8H40q-12 0-18-8z" />
      <path className="post" d="M136 119h48v16h-48z" />
    </svg>
  )
}
