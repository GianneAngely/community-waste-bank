import { useState } from 'react'
import { reportCsv } from '../core/csv'
import { formatKg } from '../core/money'
import { monthsEnding, periodReport } from '../core/reports'
import { download, showDate, showMonth, Swatch, today, useApp } from '../ui'

export function Reports() {
  const { book, money } = useApp()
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
      <div className="report-tools no-print">
        <h1>Reports</h1>
        <label>Covers
          <select value={length} onChange={(e) => setLength(Number(e.target.value) as 1 | 6)}>
            <option value={1}>One month</option>
            <option value={6}>Six months</option>
          </select>
        </label>
        <label>{length === 1 ? 'Month' : 'Ending in'}
          <input type="month" value={month} max={today().slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} />
        </label>
        <button className="primary" onClick={() => print()}>Print report</button>
        <button onClick={() => download(`waste-bank-${months[0]}-to-${month}.csv`, reportCsv(book, months, each), 'text/csv')}>Download CSV</button>
      </div>

      <article className="sheet">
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
                    <th scope="row"><Swatch color={m.color} /> {m.name}</th>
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
    </>
  )
}
