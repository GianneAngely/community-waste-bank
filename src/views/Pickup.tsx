import { useState } from 'react'
import { addEntry, byTime, entryGrams, stock } from '../core/ledger'
import { formatKg, parseKg, parseMoney } from '../core/money'
import type { Entry, Sale } from '../core/types'
import { Icon } from '../Icon'
import { Bar, Sheet } from '../shell'
import { explain, newId, showDate, today, useApp } from '../ui'
import { EntrySheet } from './Passbooks'

export function Pickup() {
  const { book, money } = useApp()
  const stored = stock(book.entries)
  const available = book.materials.filter((m) => (stored.get(m.id) ?? 0) > 0)
  const waiting = available.reduce((sum, m) => sum + stored.get(m.id)!, 0)
  const [open, setOpen] = useState<'record' | Entry>()
  const sales = book.entries.filter((e): e is Sale => e.kind === 'sale').sort(byTime).reverse()

  return (
    <>
      <Bar title="Pickups" />
      <header className="hero">
        <p className="amount"><b>{formatKg(waiting)} kg</b> <span>waiting for pickup. It counts as sent to recyclers once the pickup is written down.</span></p>
        <div className="actions"><button className="primary" disabled={!available.length} onClick={() => setOpen('record')}>Record a pickup</button></div>
      </header>
      <div className="page split">
        <section className="group">
          <h2>In storage</h2>
          {available.length ? (
            <ul className="rows">
              {available.map((m) => <li key={m.id}><div className="row"><span><strong>{m.name}</strong></span><b className="num">{formatKg(stored.get(m.id)!)} kg</b></div></li>)}
            </ul>
          ) : <div className="empty"><Icon name="pickups" /><p>Nothing is stored right now. Deposits fill this list.</p></div>}
        </section>
        <section className="group">
          <h2>Past pickups</h2>
          {sales.length ? (
            <ul className="rows">
              {sales.map((sale) => (
                <li key={sale.id}>
                  <button className={sale.voided ? 'row voided' : 'row'} onClick={() => setOpen(sale)}>
                    <span><strong>{showDate(sale.date)}</strong><small>{sale.buyer}</small>{sale.voided && <em>Voided: {sale.voided.reason}</em>}</span>
                    <span className="num"><b>{formatKg(entryGrams(sale), 0)} kg</b><small>{money(sale.received)}</small></span><Icon name="next" />
                  </button>
                </li>
              ))}
            </ul>
          ) : <div className="empty"><Icon name="pickups" /><p>No pickups yet.</p></div>}
        </section>
      </div>
      {open === 'record' && <PickupForm onClose={() => setOpen(undefined)} />}
      {typeof open === 'object' && <EntrySheet entry={open} onClose={() => setOpen(undefined)} />}
    </>
  )
}

function PickupForm({ onClose }: { onClose: () => void }) {
  const { book, save, say } = useApp()
  const stored = stock(book.entries)
  const available = book.materials.filter((m) => (stored.get(m.id) ?? 0) > 0)
  const [buyer, setBuyer] = useState('')
  const [received, setReceived] = useState('')
  const [weights, setWeights] = useState<Record<string, string>>({})
  const [error, setError] = useState('')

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
      onClose()
    } catch {
      setError('This device could not save the pickup. Try again.')
    }
  }

  return (
    <Sheet title="Record a pickup" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="taken">
          <p>Weight taken, in kg</p>
          <button type="button" onClick={() => setWeights(Object.fromEntries(available.map((m) => [m.id, String(stored.get(m.id)! / 1000)])))}>Everything</button>
        </div>
        <ul className="rows pickup">
          {available.map((m, i) => (
            <li key={m.id}><label className="row">
              <span><strong>{m.name}</strong><small>{formatKg(stored.get(m.id)!)} kg stored</small></span>
              <input inputMode="decimal" autoComplete="off" aria-label={`${m.name} taken, in kg`} placeholder="0.0" data-first={i ? undefined : true}
                value={weights[m.id] ?? ''} onChange={(e) => setWeights({ ...weights, [m.id]: e.target.value })} />
            </label></li>
          ))}
        </ul>
        <div className="pair">
          <label>Picked up by <input value={buyer} autoComplete="off" onChange={(e) => setBuyer(e.target.value)} placeholder="Collector" /></label>
          <label>Money received, {book.settings.currency} <input inputMode="decimal" autoComplete="off" value={received} placeholder="0" onChange={(e) => setReceived(e.target.value)} /></label>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions"><button className="primary">Save pickup</button></div>
      </form>
    </Sheet>
  )
}
