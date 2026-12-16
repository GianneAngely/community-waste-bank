import { useState } from 'react'
import { addEntry, balances, entryGrams, passbook, voidEntry } from '../core/ledger'
import { formatKg, parseMoney } from '../core/money'
import type { Entry, Household } from '../core/types'
import { Dialog, explain, newId, passbookNumber, showDate, today, useApp } from '../ui'

export function Passbooks({ householdId }: { householdId?: string }) {
  const { book, money } = useApp()
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const household = book.households.find((h) => h.id === householdId)
  if (household) return <Passbook household={household} />

  const savings = balances(book.entries)
  const words = query.toLowerCase().trim()
  const found = book.households.filter((h) => `${h.name} ${h.address}`.toLowerCase().includes(words))
  return (
    <>
      <header className="band title-row">
        <h1>Passbooks</h1>
        <button className="primary" onClick={() => setAdding(true)}>Add household</button>
      </header>
      <div className="page">
      {book.households.length > 0 && (
        <label className="search">
          Find a household
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name or address" />
        </label>
      )}
      {found.length ? (
        <ul className="books">
          {found.map((h) => (
            <li key={h.id}>
              <a href={`#/passbooks/${h.id}`}>
                <small>{passbookNumber(book, h.id)}</small>
                <span><strong>{h.name}</strong><span>{h.address}{h.left && ', left'}</span></span>
                <b className="num">{money(savings.get(h.id) ?? 0)}</b>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">{book.households.length ? `No household matches "${query}".` : 'No households yet. Add the first one to open its passbook.'}</p>
      )}
      </div>
      {adding && <HouseholdForm onClose={() => setAdding(false)} />}
    </>
  )
}

function HouseholdForm({ household, onClose }: { household?: Household; onClose: () => void }) {
  const { book, save, say } = useApp()
  const [form, setForm] = useState(household ?? { id: newId(), name: '', address: '', phone: '', joined: today() })
  const [error, setError] = useState('')
  const set = (change: Partial<Household>) => setForm({ ...form, ...change })
  const owed = balances(book.entries).get(form.id) ?? 0

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const clean = { ...form, name: form.name.trim(), address: form.address.trim() }
    if (!clean.name || !clean.address) return setError('Fill in both the name and the address.')
    try {
      await save({
        ...book,
        households: household ? book.households.map((h) => (h.id === clean.id ? clean : h)) : [...book.households, clean],
      })
      say(`${clean.name} saved`)
      onClose()
    } catch {
      setError('This device could not save the household. Try again.')
    }
  }

  return (
    <Dialog title={household ? 'Edit household' : 'Add household'} onClose={onClose}>
      <form onSubmit={submit}>
        <label>Name <input value={form.name} onChange={(e) => set({ name: e.target.value })} autoFocus /></label>
        <label>House number or lane <input value={form.address} onChange={(e) => set({ address: e.target.value })} /></label>
        <label>Phone, optional <input type="tel" value={form.phone ?? ''} onChange={(e) => set({ phone: e.target.value })} /></label>
        <label>Member since <input type="date" required value={form.joined} max={today()} onChange={(e) => set({ joined: e.target.value })} /></label>
        {household && (
          <label className="check">
            <input type="checkbox" checked={!!form.left} disabled={!form.left && owed > 0}
              onChange={(e) => set({ left: e.target.checked ? today() : undefined })} />
            No longer a member
            {!form.left && owed > 0 && <span className="hint">Pay out the savings before closing this passbook.</span>}
          </label>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button className="primary">Save household</button>
          <button type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Dialog>
  )
}

function Passbook({ household }: { household: Household }) {
  const { book, money } = useApp()
  const [open, setOpen] = useState<'edit' | 'withdraw' | Entry | null>(null)
  const rows = passbook(book.entries, household.id)
  const balance = rows.at(-1)?.balance ?? 0
  const name = (id: string) => book.materials.find((m) => m.id === id)?.name
  const brought = rows.reduce((sum, { entry }) => sum + (entry.voided ? 0 : entryGrams(entry)), 0)

  return (
    <>
      <header className="band">
        <a className="no-print" href="#/passbooks">All passbooks</a>
        <div className="title-row">
          <div>
            <p className="print-only">{book.settings.community || 'Community Waste Bank'}{book.settings.isSample && ', sample data'}</p>
            <h1>{household.name}</h1>
            <p>Passbook {passbookNumber(book, household.id)}, {household.address}. Member since {showDate(household.joined)}.</p>
          </div>
          <p className="savings">Savings <b>{money(balance)}</b> {formatKg(brought)} kg brought in so far</p>
        </div>
        <div className="actions no-print">
          {!household.left && <a className="button primary" href={`#/weigh-in/${household.id}`}>Weigh in</a>}
          <button onClick={() => setOpen('withdraw')} disabled={balance <= 0}>Withdraw savings</button>
          <button onClick={() => print()}>Print passbook</button>
          <button onClick={() => setOpen('edit')}>Edit household</button>
        </div>
      </header>
      <div className="page scroll">
        <table className="passbook">
          <thead>
            <tr><th>Date</th><th>Entry</th><th className="num">In</th><th className="num">Out</th><th className="num">Savings</th><th className="no-print"><span className="sr">Correct</span></th></tr>
          </thead>
          <tbody>
            {rows.map(({ entry, change, balance }) => (
              <tr key={entry.id} className={entry.voided ? 'voided' : ''}>
                <td className="nowrap">{showDate(entry.date)}</td>
                <td>
                  <span>{entry.kind === 'deposit'
                    ? entry.lines.map((line) => `${name(line.materialId)} ${formatKg(line.grams)}\u00a0kg`).join(', ')
                    : 'Savings paid out'}</span>
                  {entry.voided && <em>Voided: {entry.voided.reason}</em>}
                </td>
                <td className="num">{entry.voided ? <i className="void">Void</i> : change > 0 && money(change)}</td>
                <td className="num">{change < 0 && money(-change)}</td>
                <td className="num">{money(balance)}</td>
                <td className="num no-print">{!entry.voided && <button className="quiet" onClick={() => setOpen(entry)}>Void</button>}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={6}>This passbook is empty. The first deposit will appear here.</td></tr>}
          </tbody>
        </table>
      </div>
      {open === 'edit' && <HouseholdForm household={household} onClose={() => setOpen(null)} />}
      {open === 'withdraw' && <WithdrawForm household={household} balance={balance} onClose={() => setOpen(null)} />}
      {open && typeof open === 'object' && <VoidForm entry={open} onClose={() => setOpen(null)} />}
    </>
  )
}

function WithdrawForm({ household, balance, onClose }: { household: Household; balance: number; onClose: () => void }) {
  const { book, save, say, money } = useApp()
  const [amount, setAmount] = useState('')
  const [error, setError] = useState('')
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const value = parseMoney(amount, book.settings.currency)
    if (!value) return setError('Type the amount as a plain number, without thousand separators.')
    const result = addEntry(book, { id: newId(), createdAt: Date.now(), date: today(), kind: 'withdrawal', householdId: household.id, amount: value })
    if (result.problem) return setError(explain(result.problem, book))
    try {
      await save({ ...book, entries: result.entries })
      say(`${money(value)} paid out to ${household.name}`)
      onClose()
    } catch {
      setError('This device could not save the withdrawal. Do not pay out yet, and try again.')
    }
  }
  return (
    <Dialog title="Withdraw savings" onClose={onClose}>
      <form onSubmit={submit}>
        <p>{household.name} has {money(balance)} in savings.</p>
        <label>Amount in {book.settings.currency} <input inputMode="decimal" autoComplete="off" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button className="primary">Withdraw savings</button>
          <button type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Dialog>
  )
}

export function VoidForm({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const { book, save, say } = useApp()
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!reason.trim()) return setError('Write a short reason, so anyone reading the book understands the correction.')
    const result = voidEntry(book, entry.id, reason.trim(), Date.now())
    if (result.problem) return setError(explain(result.problem, book))
    try {
      await save({ ...book, entries: result.entries })
      say('Entry voided. Record the correct one if needed.')
      onClose()
    } catch {
      setError('This device could not save the correction. Try again.')
    }
  }
  return (
    <Dialog title="Void this entry" onClose={onClose}>
      <form onSubmit={submit}>
        <p>The entry from {showDate(entry.date)} stays in the book, crossed out, and stops counting.</p>
        <label>Reason <input value={reason} autoFocus placeholder="Weight typed wrong" onChange={(e) => setReason(e.target.value)} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button className="primary">Void entry</button>
          <button type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Dialog>
  )
}
