import { active, balances, stock } from '../core/ledger'
import { formatKg } from '../core/money'
import { monthsEnding, periodReport } from '../core/reports'
import { showMonth, today, useApp } from '../ui'

const BLOCK_SIZES = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 5000].map((kg) => kg * 1000)

export function Overview() {
  const { book, money } = useApp()
  const month = today().slice(0, 7)
  const stored = stock(book.entries)
  const sent = new Map<string, number>()
  for (const entry of active(book.entries))
    if (entry.kind === 'sale') for (const line of entry.lines) sent.set(line.materialId, (sent.get(line.materialId) ?? 0) + line.grams)

  const columns = book.materials
    .map((material) => ({ material, stored: stored.get(material.id) ?? 0, sent: sent.get(material.id) ?? 0 }))
    .filter((column) => column.stored + column.sent > 0)
  const sentTotal = columns.reduce((sum, column) => sum + column.sent, 0)
  const storedTotal = columns.reduce((sum, column) => sum + column.stored, 0)
  const tallest = Math.max(...columns.map((column) => column.stored + column.sent), 0)
  const block = BLOCK_SIZES.find((size) => tallest / size <= 72) ?? BLOCK_SIZES.at(-1)!

  if (!columns.length)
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

  const report = periodReport(book, month)
  const months = monthsEnding(month, 6)
  const history = months.map((m) => periodReport(book, m))
  const peak = Math.max(...history.map((h) => h.collectedTotal), 1)
  const gaveThisMonth = new Set(
    active(book.entries).flatMap((e) => (e.kind === 'deposit' && e.date.startsWith(month) ? [e.householdId] : [])))
  const members = book.households.filter((h) => !h.left)
  const owed = [...balances(book.entries).values()].reduce((sum, value) => sum + value, 0)

  return (
    <>
      <section className="pile">
        <div className="pile-head">
          <h1><b>{formatKg(sentTotal, 0)} kg</b> sent to recyclers</h1>
          <p>{formatKg(storedTotal, 0)} kg more is sorted and waiting for pickup.</p>
          <a className="button primary" href="#/weigh-in">Weigh in a household</a>
        </div>
        <div className="heaps">
          {columns.map(({ material, ...weight }) => {
            const sentBlocks = Math.round(weight.sent / block)
            const storedBlocks = Math.max(weight.stored > 0 ? 1 : 0, Math.round(weight.stored / block))
            return (
              <figure key={material.id}>
                <div className="heap" style={{ color: material.color }} aria-hidden="true">
                  {Array.from({ length: sentBlocks + storedBlocks }, (_, i) => <i key={i} className={i < sentBlocks ? 'sent' : 'stored'} />)}
                </div>
                <figcaption>
                  <strong>{material.name}</strong>
                  <span>{formatKg(weight.sent, 0)} kg sent</span>
                  <span>{formatKg(weight.stored, 0)} kg here</span>
                </figcaption>
              </figure>
            )
          })}
        </div>
        <p className="key">
          <span><i className="sent" /> Sent to a recycler</span>
          <span><i className="stored" /> Still stored here</span>
          <span>Each block is {formatKg(block, 0)} kg</span>
        </p>
      </section>

      <div className="split">
        <section>
          <h2>{report.depositors} of {report.members} households brought something in {showMonth(month)}</h2>
          <ul className="lanes">
            {members.map((household) => (
              <li key={household.id}>
                <a href={`#/passbooks/${household.id}`} className={gaveThisMonth.has(household.id) ? 'gave' : ''}
                  title={`${household.name}, ${household.address}`}>
                  <span className="sr">{household.name}, {household.address}, {gaveThisMonth.has(household.id) ? 'brought material' : 'not yet'}</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="hint">Each square is a household. Filled squares have deposited this month. Select one to open its passbook.</p>
        </section>
        <section>
          <h2>Collected in the last six months</h2>
          <table className="bars">
            <tbody>
              {months.map((m, i) => (
                <tr key={m}>
                  <th scope="row">{showMonth(m, 'short')}</th>
                  <td><i style={{ width: `${(history[i].collectedTotal / peak) * 100}%` }} /></td>
                  <td className="num">{formatKg(history[i].collectedTotal, 0)} kg</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="hint">{showMonth(month)} is still running. Households hold {money(owed)} in savings.</p>
        </section>
      </div>
    </>
  )
}
