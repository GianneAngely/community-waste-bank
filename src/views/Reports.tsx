import { useState } from 'react'
import { reportCsv } from '../core/csv'
import { active, stock } from '../core/ledger'
import { formatKg } from '../core/money'
import { monthsEnding, periodReport } from '../core/reports'
import { Icon } from '../Icon'
import { Bar } from '../shell'
import { download, showDate, showMonth, today, useApp } from '../ui'

export function Reports() {
  const { book, money } = useApp()
  const [part, setPart] = useState<'figures' | 'print'>('figures')
  const [length, setLength] = useState<1 | 6>(1)
  const [month, setMonth] = useState(today().slice(0, 7))
  const months = monthsEnding(month, length)
  const each = months.map((m) => periodReport(book, m))
  const whole = periodReport(book, months[0], month)
  const materials = book.materials.filter((m) => whole.collected.has(m.id) || whole.sent.has(m.id))
  const title = length === 1 ? showMonth(month) : `${showMonth(months[0])} to ${showMonth(month)}`
  const share = (depositors: number, members: number) => (members ? `${Math.round((depositors / members) * 100)}%` : '0%')

  return (
    <>
      <Bar title="Reports" back="#/more" />
      <div className="page">
      <Segments label="Part of the reports" value={part} onChange={setPart} options={[['figures', 'So far'], ['print', 'To print']]} />
      {part === 'figures' && <Glance />}
      {part === 'print' && (
        <div className="report-tools no-print">
          <Segments label="Period" value={length} onChange={setLength} options={[[1, 'One month'], [6, 'Six months']]} />
          <div className="stepper">
            <button className="icon-button" aria-label="Earlier" onClick={() => setMonth(monthsEnding(month, 2)[0])}><Icon name="previous" /></button>
            <span aria-live="polite">{length === 6 && <small>Ending in </small>}{showMonth(month)}</span>
            <button className="icon-button" aria-label="Later" disabled={month >= today().slice(0, 7)} onClick={() => setMonth(next(month))}><Icon name="next" /></button>
          </div>
          <div className="actions">
            <button className="primary" onClick={() => print()}><Icon name="print" />Print</button>
            <button onClick={() => download(`waste-bank-${months[0]}-to-${month}.csv`, reportCsv(book, months, each), 'text/csv')}><Icon name="save" />CSV</button>
          </div>
        </div>
      )}

      <article className={part === 'print' ? 'sheet' : 'sheet print-only'}>
        <header>
          <p>{book.settings.community || 'Community Waste Bank'}{book.settings.isSample && ', sample data'}</p>
          <h2>{title}</h2>
        </header>
        <dl>
          <div><dt>Collected</dt><dd>{formatKg(whole.collectedTotal)} kg</dd></div>
          <div><dt>Sent to recyclers</dt><dd>{formatKg(whole.sentTotal)} kg</dd></div>
          <div><dt>Households that deposited</dt><dd>{whole.depositors} of {whole.members}</dd></div>
        </dl>

        <h3>Weight by material, in kg</h3>
        {materials.length ? (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Material</th>
                  {length === 6 && months.map((m) => <th key={m} className="num">{showMonth(m, 'short')}</th>)}
                  <th className="num">Collected</th>
                  <th className="num">Sent</th>
                </tr>
              </thead>
              <tbody>
                {materials.map((m) => (
                  <tr key={m.id}>
                    <th scope="row">{m.name}</th>
                    {length === 6 && each.map((r, i) => <td key={i} className="num">{formatKg(r.collected.get(m.id) ?? 0)}</td>)}
                    <td className="num">{formatKg(whole.collected.get(m.id) ?? 0)}</td>
                    <td className="num">{formatKg(whole.sent.get(m.id) ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="hint">Nothing was recorded in this period.</p>}

        {length === 6 ? (
          <>
            <h3>Households depositing each month</h3>
            <table>
              <thead><tr>{months.map((m) => <th key={m} className="num">{showMonth(m, 'short')}</th>)}</tr></thead>
              <tbody>
                <tr>{each.map((r, i) => <td key={i} className="num">{r.depositors} of {r.members}</td>)}</tr>
                <tr>{each.map((r, i) => <td key={i} className="num">{share(r.depositors, r.members)}</td>)}</tr>
              </tbody>
            </table>
          </>
        ) : whole.top.length > 0 && (
          <>
            <h3>Most material brought in</h3>
            <ol>{whole.top.map(({ household, grams }) => <li key={household.id}>{household.name}, {household.address} <span className="num">{formatKg(grams)} kg</span></li>)}</ol>
          </>
        )}

        <h3>Money</h3>
        <table>
          <tbody>
            <tr><th scope="row">Credited to households</th><td className="num">{money(whole.credited)}</td></tr>
            <tr><th scope="row">Paid out to households</th><td className="num">{money(whole.withdrawn)}</td></tr>
            <tr><th scope="row">Received from recyclers</th><td className="num">{money(whole.received)}</td></tr>
          </tbody>
        </table>
        <footer>Prepared {showDate(today())}. Covers {showDate(whole.from)} to {showDate(whole.to)}. Voided entries are not counted.</footer>
      </article>
      </div>
    </>
  )
}

const next = (month: string) => {
  const [year, number] = month.split('-').map(Number)
  return number === 12 ? `${year + 1}-01` : `${year}-${String(number + 1).padStart(2, '0')}`
}

function Segments<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (value: T) => void }) {
  return (
    <fieldset className="segments no-print">
      <legend className="sr">{label}</legend>
      {options.map(([id, text]) => <label key={id}><input type="radio" name={label} checked={id === value} onChange={() => onChange(id)} />{text}</label>)}
    </fieldset>
  )
}

/** Where all material went so far, and how the last six months compare. */
function Glance() {
  const { book } = useApp()
  const stored = stock(book.entries), sent = new Map<string, number>()
  for (const entry of active(book.entries))
    if (entry.kind === 'sale') for (const line of entry.lines) sent.set(line.materialId, (sent.get(line.materialId) ?? 0) + line.grams)
  const rows = book.materials.map((m) => ({ ...m, sent: sent.get(m.id) ?? 0, waits: stored.get(m.id) ?? 0 })).filter((m) => m.sent + m.waits)
  if (!rows.length) return <div className="empty no-print"><Icon name="reports" /><p>Nothing has been weighed yet. The figures appear after the first deposit.</p></div>
  const months = monthsEnding(today().slice(0, 7), 6).map((month) => ({ month, grams: periodReport(book, month).collectedTotal }))
  const most = Math.max(...rows.map((m) => m.sent + m.waits)), peak = Math.max(...months.map((m) => m.grams), 1)
  return (
    <div className="glance split no-print">
      <section>
        <h2>By material, so far</h2>
        <table>
          <thead><tr><th>Material</th><th><span className="sr">Share</span></th><th className="num"><i className="key" />Sent, kg</th><th className="num"><i className="key waits" />Waiting, kg</th></tr></thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id}>
                <th scope="row">{m.name}</th>
                <td><div className="track"><i style={{ width: `${(m.sent / most) * 100}%` }} /><i className="waits" style={{ width: `${(m.waits / most) * 100}%` }} /></div></td>
                <td className="num">{formatKg(m.sent, 0)}</td>
                <td className="num">{formatKg(m.waits, 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section>
        <h2>Collected each month</h2>
        <table>
          <thead><tr><th>Month</th><th><span className="sr">Share</span></th><th className="num">Collected, kg</th></tr></thead>
          <tbody>
            {months.map(({ month, grams }) => (
              <tr key={month}>
                <th scope="row">{showMonth(month, 'short')}</th>
                <td><div className="track"><i style={{ width: `${(grams / peak) * 100}%` }} /></div></td>
                <td className="num">{formatKg(grams, 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  )
}
