import { useEffect, useRef, useState } from 'react'
import { active, stock } from '../core/ledger'
import { formatKg } from '../core/money'
import { periodReport } from '../core/reports'
import { calm, Scene } from '../studio/Scene'
import { dialMax } from '../studio/dial'
import { Icon } from '../Icon'
import { Bar } from '../shell'
import { showMonth, today, useApp } from '../ui'

const sum = (weights: Map<string, number>) => [...weights.values()].reduce((total, grams) => total + grams, 0)

// What this page showed last time, so a weighing or pickup recorded since then can be seen arriving.
let last: { sent: number; collected: number } | undefined

export function Overview() {
  const { book } = useApp()
  const month = today().slice(0, 7), title = <><span className="phone-only">{book.settings.community || 'Community Waste Bank'}</span><span className="wide-only">Overview</span></>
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
        <Bar title={title} />
        <Scene still="overview" motion={{ sack: 'empty', black: [0, 0], red: [0, 0], max: 1_000_000 }} />
        <div className="words">
          <h2 className="big">Nothing weighed yet</h2>
          <p>Add your households and prices, then record the first bag someone brings in.</p>
          <a className="button primary go" href="#/passbooks">Add households</a>
          <a className="button go second" href="#/settings">Set prices</a>
        </div>
      </section>
    )

  const changed = !before || before.sent !== sentTotal || before.collected !== collected
  return (
    <section className="studio overview">
      <Bar title={title} />
      <Scene still="overview" motion={{
        sack: !before ? 'drop' : changed ? 'swap' : 'rest', black: [before?.sent ?? 0, sentTotal], red: [before?.collected ?? 0, collected], max: dialMax(collected),
        onCount: (grams) => { if (number.current) number.current.textContent = formatKg(grams, 0) },
      }} />
      <div className="words">
        <h2>
          <span className="sr">{formatKg(sentTotal, 0)} kg sent to recyclers</span>
          <span aria-hidden="true"><span className="figure"><span ref={number}>{formatKg(calm() ? sentTotal : before?.sent ?? 0, 0)}</span> <small>kg</small></span> sent to recyclers</span>
        </h2>
        <div className="tiles">
          <a href="#/pickups"><span><i className="red-hand" aria-hidden="true" />Waiting for pickup</span><strong>{formatKg(storedTotal, 0)} kg</strong><Icon name="next" /></a>
          <a href="#/reports"><span>Households in {showMonth(month, 'short')}</span><strong>{report.depositors} of {report.members}</strong><Icon name="next" /></a>
        </div>
      </div>
    </section>
  )
}
