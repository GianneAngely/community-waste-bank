import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { active, stock } from '../core/ledger'
import { formatKg } from '../core/money'
import { periodReport } from '../core/reports'
import { showMonth, today, useApp } from '../ui'
import '../studio/studio.css'

const sum = (weights: Map<string, number>) => [...weights.values()].reduce((total, grams) => total + grams, 0)

// What this page showed last time, so a weighing or pickup recorded since then can be seen arriving.
let last: { sent: Map<string, number>; collected: number } | undefined

/** Two looks to choose from: `?look=bales` shows the second one. */
const look = new URLSearchParams(location.search).get('look') === 'bales' ? 'bales' : 'scale'

export function Overview() {
  const { book } = useApp()
  const month = today().slice(0, 7)
  const stored = stock(book.entries)
  const sent = new Map<string, number>()
  for (const entry of active(book.entries))
    if (entry.kind === 'sale') for (const line of entry.lines) sent.set(line.materialId, (sent.get(line.materialId) ?? 0) + line.grams)
  const sentTotal = sum(sent), storedTotal = sum(stored), collected = sentTotal + storedTotal
  const [before] = useState(() => last)
  useEffect(() => { last = { sent, collected } })
  const report = periodReport(book, month)
  const layers = book.materials
    .map((m) => ({ id: m.id, name: m.name, color: m.color, now: sent.get(m.id) ?? 0, before: before ? before.sent.get(m.id) ?? 0 : 0, stored: stored.get(m.id) ?? 0 }))
  const key = JSON.stringify([useScreen(), layers])

  const played = useRef(false)
  const page = useRef<HTMLElement>(null), number = useRef<HTMLSpanElement>(null)
  const [state, setState] = useState<'waiting' | 'ready' | 'flat'>('waiting')
  useLayoutEffect(() => {
    if (!collected) return
    const holder = page.current!, canvas = document.createElement('canvas')
    let left = false, close: (() => void) | undefined
    canvas.setAttribute('aria-hidden', 'true')
    holder.prepend(canvas)
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    Promise.all([import('../studio/stage'), look === 'scale' ? import('../studio/scale') : import('../studio/bales'), document.fonts.load('700 20px "Instrument Sans Variable"', '0')])
      .then(([{ openStage }, piece]) => {
        if (left) return
        const onCount = (grams: number) => { number.current!.textContent = formatKg(grams, 0) }
        const slot = holder.querySelector('.slot')!.getBoundingClientRect(), box = canvas.getBoundingClientRect()
        const frame = { x: slot.left + slot.width / 2 - box.left, y: slot.top + slot.height / 2 - box.top, height: slot.height }
        const names = holder.querySelectorAll<HTMLElement>('.layers li')
        const onPlace = (spots: [number, number][]) => spots.forEach(([x, y], i) => { names[i].style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` })
        const moved = !played.current && (!before || before.collected !== collected || before.sent.size !== sent.size || sum(before.sent) !== sentTotal)
        played.current = true
        const built = 'buildScale' in piece
          ? piece.buildScale({ sent: [before ? sum(before.sent) : 0, sentTotal], collected: [before?.collected ?? 0, collected], drop: moved, onCount })
          : piece.buildBales({ layers: layers.filter((l) => l.now), drop: moved, first: !before, onCount })
        close = openStage(canvas, 'scaleLook' in piece ? piece.scaleLook() : piece.balesLook(), built, frame, onPlace, calm)
        setState('ready')
      })
      .catch((problem) => { console.warn(problem); canvas.remove(); if (!left) setState('flat') }) // no 3D on this device: the text stands on its own
    return () => { left = true; close?.(); canvas.remove() }
  }, [key])

  if (!collected)
    return (
      <section className="empty">
        <h1>Nothing weighed yet</h1>
        <p>Add your households and prices, then record the first bag someone brings in.</p>
        <div className="actions">
          <a className="button primary" href="#/passbooks">Add households</a>
          <a className="button" href="#/settings">Set prices</a>
        </div>
      </section>
    )

  return (
    <section className={`studio look-${look} ${state}`} ref={page}>
      <div className="slot" aria-hidden="true" />
      <div className="words">
        <h1>
          <span className="sr">{formatKg(sentTotal, 0)} kg sent to recyclers</span>
          <span aria-hidden="true"><span className="figure"><span ref={number}>{formatKg(sentTotal, 0)}</span> <small>kg</small></span> sent to recyclers</span>
        </h1>
        <p>
          {look === 'scale'
            ? <><i className="red-hand" aria-hidden="true" />{formatKg(storedTotal, 0)} kg more is waiting for pickup.</>
            : <>{formatKg(storedTotal, 0)} kg more is waiting for pickup.</>}
        </p>
        <a className="go" href="#/weigh-in">Weigh in a household</a>
        <p className="aside"><a href="#/reports">{report.depositors} of {report.members} households brought something in {showMonth(month)}</a></p>
      </div>
      <ul className={look === 'bales' ? 'layers' : 'sr'} aria-label="Sent to recyclers, by material">
        {layers.filter((l) => l.now).map((l) => <li key={l.id}>{l.name} <b>{formatKg(l.now, 0)} kg</b></li>)}
      </ul>
    </section>
  )
}

function useScreen() {
  const read = () => ({ width: document.documentElement.clientWidth, height: innerHeight })
  const [size, setSize] = useState(read)
  useLayoutEffect(() => {
    // A phone changes its height while scrolling. Only a new width is worth a new picture there.
    const follow = () => setSize((old) => { const now = read(); return !now.width || now.width === old.width && (now.width < 900 || now.height === old.height) ? old : now })
    follow()
    addEventListener('resize', follow)
    return () => removeEventListener('resize', follow)
  }, [])
  return size
}
