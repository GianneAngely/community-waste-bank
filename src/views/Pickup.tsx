import { useState } from 'react'
import { addEntry, byTime, entryGrams, stock } from '../core/ledger'
import { formatKg, parseKg, parseMoney } from '../core/money'
import type { Entry, Sale } from '../core/types'
import { explain, newId, showDate, today, useApp } from '../ui'
import { VoidForm } from './Passbooks'

export function Pickup() {
  const { book, save, say, money } = useApp()
  const stored = stock(book.entries)
  const available = book.materials.filter((m) => (stored.get(m.id) ?? 0) > 0)
  const [buyer, setBuyer] = useState('')
  const [received, setReceived] = useState('')
  const [weights, setWeights] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [voiding, setVoiding] = useState<Entry>()
  const sales = book.entries.filter((e): e is Sale => e.kind === 'sale').sort(byTime).reverse()

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const lines = []
    for (const material of available) {
      const text = weights[material.id]?.trim()
      if (!text) continue
      const grams = parseKg(text)
      if (grams === null) return setError(`The weight for ${material.name} is not a number. Type it like 12.5.`)
      if (grams) lines.push({ materialId: material.id, grams })
    }
    if (!lines.length) return setError('Fill in the weight of at least one material.')
    if (!buyer.trim()) return setError('Write who picked it up.')
    const amount = parseMoney(received || '0', book.settings.currency)
    if (amount === null) return setError('Type the money received as a plain number, without thousand separators.')
    const sale: Sale = { id: newId(), createdAt: Date.now(), date: today(), kind: 'sale', buyer: buyer.trim(), lines, received: amount }
    const result = addEntry(book, sale)
    if (result.problem) return setError(explain(result.problem, book))
    try {
      await save({ ...book, entries: result.entries })
      say(`${formatKg(entryGrams(sale))} kg recorded as sent to ${sale.buyer}`)
      setWeights({}); setReceived(''); setBuyer(''); setError('')
    } catch {
      setError('This device could not save the pickup. Try again.')
    }
  }

  return (
    <>
      <header className="band">
        <h1>Pickups</h1>
        <p>Material only counts as sent to recyclers once someone has picked it up and it is written down here.</p>
      </header>
      <div className="page split">
        <section>
          <h2>Record a pickup</h2>
          {available.length ? (
            <form onSubmit={submit}>
              <table className="pickup">
                <thead><tr><th>Material</th><th className="num">Stored</th><th>Taken, kg</th></tr></thead>
                <tbody>
                  {available.map((m) => (
                    <tr key={m.id}>
                      <th scope="row">{m.name}</th>
                      <td className="num">{formatKg(stored.get(m.id)!)} kg</td>
                      <td><input inputMode="decimal" autoComplete="off" aria-label={`${m.name} taken, in kg`} placeholder="0.0"
                        value={weights[m.id] ?? ''} onChange={(e) => setWeights({ ...weights, [m.id]: e.target.value })} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button type="button" className="quiet"
                onClick={() => setWeights(Object.fromEntries(available.map((m) => [m.id, String(stored.get(m.id)! / 1000)])))}>Everything was taken</button>
              <label>Picked up by <input value={buyer} onChange={(e) => setBuyer(e.target.value)} placeholder="Collector or recycler" /></label>
              <label>Money received, {book.settings.currency} <input inputMode="decimal" autoComplete="off" value={received} onChange={(e) => setReceived(e.target.value)} /></label>
              {error && <p className="error" role="alert">{error}</p>}
              <button className="primary">Save pickup</button>
            </form>
          ) : <p className="hint">Nothing is stored right now. Deposits fill this list.</p>}
        </section>
        <section>
          <h2>Past pickups</h2>
          {sales.length ? (
            <ul className="pickups">
              {sales.map((sale) => (
                <li key={sale.id} className={sale.voided ? 'voided' : ''}>
                  <strong>{showDate(sale.date)}</strong>
                  <span>{sale.buyer}{sale.voided && <em>Voided: {sale.voided.reason}</em>}</span>
                  <b className="num">{formatKg(entryGrams(sale), 0)} kg</b>
                  <span className="num">{money(sale.received)}</span>
                  {!sale.voided && <button className="quiet" onClick={() => setVoiding(sale)} aria-label={`Void the pickup of ${showDate(sale.date)}`}>Void</button>}
                </li>
              ))}
            </ul>
          ) : <p className="hint">No pickups yet.</p>}
        </section>
      </div>
      {voiding && <VoidForm entry={voiding} onClose={() => setVoiding(undefined)} />}
    </>
  )
}
