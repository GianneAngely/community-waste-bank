import { useEffect, useRef, useState } from 'react'
import { active, stock } from '../core/ledger'
import { formatKg } from '../core/money'
import { periodReport } from '../core/reports'
import { calm, Scene } from '../studio/Scene'
import { dialMax } from '../studio/dial'
import { showMonth, today, useApp } from '../ui'

const sum = (weights: Map<string, number>) => [...weights.values()].reduce((total, grams) => total + grams, 0)

// What this page showed last time, so a weighing or pickup recorded since then can be seen arriving.
let last: { sent: number; collected: number } | undefined

export function Overview() {
  const { book } = useApp()
  const month = today().slice(0, 7)
  const stored = stock(book.entries)
  const sent = new Map<string, number>()
  for (const entry of active(book.entries))
    if (entry.kind === 'sale') for (const line of entry.lines) sent.set(line.materialId, (sent.get(line.materialId) ?? 0) + line.grams)
  const sentTotal = sum(sent), storedTotal = sum(stored), collected = sentTotal + storedTotal
  const [before] = useState(() => last)
  useEffect(() => { last = { sent: sentTotal, collected } })
  const report = periodReport(book, month)
  const number = useRef<HTMLSpanElement>(null)

  if (!collected)
    return (
      <section className="studio overview">
        <Scene still="overview" motion={{ sack: 'empty', black: [0, 0], red: [0, 0], max: 1_000_000 }} />
        <div className="words">
          <h1 className="big">Nothing weighed yet</h1>
          <p>Add your households and prices, then record the first bag someone brings in.</p>
          <a className="button go" href="#/passbooks">Add households</a>
          <p className="aside"><a href="#/settings">Set prices</a></p>
        </div>
      </section>
    )

  const changed = !before || before.sent !== sentTotal || before.collected !== collected
  return (
    <section className="studio overview">
      <Scene still="overview" motion={{
        sack: !before ? 'drop' : changed ? 'swap' : 'rest', black: [before?.sent ?? 0, sentTotal], red: [before?.collected ?? 0, collected], max: dialMax(collected),
        onCount: (grams) => { if (number.current) number.current.textContent = formatKg(grams, 0) },
      }} />
      <div className="words">
        <h1>
          <span className="sr">{formatKg(sentTotal, 0)} kg sent to recyclers</span>
          <span aria-hidden="true"><span className="figure"><span ref={number}>{formatKg(calm() ? sentTotal : before?.sent ?? 0, 0)}</span> <small>kg</small></span> sent to recyclers</span>
        </h1>
        <p><i className="red-hand" aria-hidden="true" />{formatKg(storedTotal, 0)} kg more is waiting for pickup.</p>
        <a className="button go" href="#/weigh-in">Weigh in a household</a>
        <p className="aside"><a href="#/reports">{report.depositors} of {report.members} households brought something in {showMonth(month)}</a></p>
      </div>
    </section>
  )
}
