import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { addEntry, balances, entryGrams, lineValue, passbook, voidEntry } from '../core/ledger'
import { formatKg, parseMoney } from '../core/money'
import type { Entry, Household } from '../core/types'
import { Icon } from '../Icon'
import { Bar, Sheet } from '../shell'
import { explain, newId, passbookNumber, showDate, today, useApp } from '../ui'

/** A list on a phone, with each passbook as its own screen. On a larger screen the two stand side by side. */
export function Passbooks({ householdId }: { householdId?: string }) {
  const { book, money } = useApp()
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const household = book.households.find((h) => h.id === householdId)
  const savings = balances(book.entries)
  const found = book.households.filter((h) => `${h.name} ${h.address}`.toLowerCase().includes(query.toLowerCase().trim()))
  return (
    <div className={household ? 'panes open' : 'panes'}>
      <Bar title={household ? `Passbook ${passbookNumber(book, household.id)}` : 'Passbooks'} back={household && '#/passbooks'}>
        <button className={household ? 'icon-button add wide-only' : 'icon-button add'} aria-label="Add household" onClick={() => setAdding(true)}><Icon name="plus" /></button>
      </Bar>
      <section className="list no-print" aria-label="Households">
        {book.households.length > 0 && (
          <div className="search"><Icon name="search" /><input type="search" aria-label="Find a household" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name or address" /></div>
        )}
        {found.length ? (
          <ul className="rows">
            {found.map((h) => (
              <li key={h.id}>
                <a className="row" href={`#/passbooks/${h.id}`} aria-current={h.id === householdId ? 'true' : undefined}>
                  <span><strong>{h.name}</strong><small>{passbookNumber(book, h.id)}, {h.address}{h.left && ', left'}</small></span>
                  <b className="num">{money(savings.get(h.id) ?? 0)}</b><Icon name="next" />
                </a>
              </li>
            ))}
          </ul>
        ) : book.households.length ? <p className="hint">No household matches "{query}".</p> : (
          <div className="empty">
            <Icon name="passbooks" />
            <h2>No passbooks yet</h2>
            <p>Every household gets one. Their savings and everything they bring in is written there.</p>
            <button className="primary" onClick={() => setAdding(true)}>Add household</button>
          </div>
        )}
      </section>
      {household ? <Passbook key={household.id} household={household} />
        : book.households.length > 0 && <div className="empty wide-only"><Icon name="passbooks" /><p>Choose a household to see its passbook.</p></div>}
      {adding && <HouseholdForm onClose={() => setAdding(false)} onSaved={(id) => { if (matchMedia('(min-width: 1100px)').matches) setTimeout(() => { location.hash = `#/passbooks/${id}` }, 60) }} />}
    </div>
  )
}

export function HouseholdForm({ household, onClose, onSaved }: { household?: Household; onClose: () => void; onSaved?: (id: string) => void }) {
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
      onSaved?.(clean.id)
    } catch {
      setError('This device could not save the household. Try again.')
    }
  }

  return (
    <Sheet title={household ? 'Edit household' : 'Add household'} onClose={onClose}>
      <form onSubmit={submit}>
        <label>Name <input data-first value={form.name} autoComplete="off" onChange={(e) => set({ name: e.target.value })} /></label>
        <label>House number or lane <input value={form.address} autoComplete="off" onChange={(e) => set({ address: e.target.value })} /></label>
        <label>Phone, optional <input type="tel" value={form.phone ?? ''} autoComplete="off" onChange={(e) => set({ phone: e.target.value })} /></label>
        <label>Member since <input type="date" required value={form.joined} max={today()} onChange={(e) => set({ joined: e.target.value })} /></label>
        {household && (
          <label className="switch-row">
            <span>Still a member{!form.left && owed > 0 && <small>Pay out the savings before closing this passbook.</small>}</span>
            <input type="checkbox" role="switch" checked={!form.left} disabled={!form.left && owed > 0}
              onChange={(e) => set({ left: e.target.checked ? undefined : today() })} />
          </label>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions"><button className="primary">Save household</button></div>
      </form>
    </Sheet>
  )
}

function Passbook({ household }: { household: Household }) {
  const { book, money } = useApp()
  const [open, setOpen] = useState<'menu' | 'edit' | 'withdraw' | Entry | null>(null)
  const [printing, setPrinting] = useState(false)
  useEffect(() => { // on paper the oldest entry comes first, as in a real passbook
    const before = () => flushSync(() => setPrinting(true)), after = () => setPrinting(false)
    addEventListener('beforeprint', before)
    addEventListener('afterprint', after)
    return () => { removeEventListener('beforeprint', before); removeEventListener('afterprint', after) }
  }, [])
  const rows = passbook(book.entries, household.id)
  const balance = rows.at(-1)?.balance ?? 0
  const name = (id: string) => book.materials.find((m) => m.id === id)?.name
  const brought = rows.reduce((sum, { entry }) => sum + (entry.voided ? 0 : entryGrams(entry)), 0)
  const close = () => setOpen(null)

  return (
    <article className="detail">
      <header className="hero">
        <div>
          <p className="print-only">{book.settings.community || 'Community Waste Bank'}{book.settings.isSample && ', sample data'}</p>
          <h2>{household.name}</h2>
          <p>{household.address}. <span className="print-only">Passbook {passbookNumber(book, household.id)}. </span>Member since {showDate(household.joined)}.</p>
        </div>
        <button className="icon-button no-print" aria-label={`More for ${household.name}`} aria-haspopup="dialog" onClick={() => setOpen('menu')}><Icon name="dots" /></button>
        <p className="amount"><span>Savings</span> <b>{money(balance)}</b> <span>{formatKg(brought)} kg brought in so far</span></p>
        <div className="actions no-print">
          {!household.left && <a className="button primary" href={`#/weigh-in/${household.id}`}>Weigh in</a>}
          <button onClick={() => setOpen('withdraw')} disabled={balance <= 0}>Withdraw</button>
        </div>
      </header>
      {rows.length ? (
        <table className="passbook">
          <thead>
            <tr><th>Date</th><th>Entry</th><th className="num">In</th><th className="num">Out</th><th className="num">Savings</th><th className="no-print"><span className="sr">Details</span></th></tr>
          </thead>
          <tbody>
            {(printing ? rows : rows.toReversed()).map(({ entry, change, balance }) => (
              <tr key={entry.id} className={entry.voided ? 'voided' : ''}>
                <td className="nowrap">{showDate(entry.date)}</td>
                <td>
                  <span>{entry.kind === 'deposit'
                    ? entry.lines.map((line) => `${name(line.materialId)} ${formatKg(line.grams)} kg`).join(', ')
                    : 'Savings paid out'}</span>
                  {entry.voided && <em>Voided: {entry.voided.reason}</em>}
                </td>
                <td className="num">{entry.voided ? <i className="void">Void</i> : change > 0 && money(change)}</td>
                <td className="num">{change < 0 && money(-change)}</td>
                <td className="num">{money(balance)}</td>
                <td className="no-print"><button className="open-row" aria-label={`Details of ${showDate(entry.date)}`} onClick={() => setOpen(entry)}><Icon name="next" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <div className="empty"><Icon name="weigh" /><p>This passbook is empty. The first deposit will appear here.</p></div>}

      {open === 'menu' && (
        <Sheet title={household.name} onClose={close}>
          <ul className="rows">
            <li><button className="row" onClick={() => { close(); setTimeout(() => print(), 60) }}><Icon name="print" /><span><strong>Print passbook</strong></span></button></li>
            <li><button className="row" onClick={() => setOpen('edit')}><Icon name="edit" /><span><strong>Edit household</strong></span></button></li>
          </ul>
        </Sheet>
      )}
      {open === 'edit' && <HouseholdForm household={household} onClose={close} />}
      {open === 'withdraw' && <WithdrawForm household={household} balance={balance} onClose={close} />}
      {open && typeof open === 'object' && <EntrySheet entry={open} onClose={close} />}
    </article>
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
    <Sheet title="Withdraw savings" onClose={onClose}>
      <form onSubmit={submit}>
        <p>{household.name} has {money(balance)} in savings.</p>
        <label>Amount in {book.settings.currency} <input data-first className="large" inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions"><button className="primary">Withdraw savings</button></div>
      </form>
    </Sheet>
  )
}

/** Everything about one entry. Voiding it is a second step here, and needs a reason. */
export function EntrySheet({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const { book, save, say, money } = useApp()
  const [voiding, setVoiding] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const name = (id: string) => book.materials.find((m) => m.id === id)?.name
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
  const title = { deposit: 'Deposit', withdrawal: 'Savings paid out', sale: 'Pickup' }[entry.kind]
  return (
    <Sheet title={`${title}, ${showDate(entry.date)}`} onClose={onClose}>
      <ul className="receipt">
        {entry.kind !== 'withdrawal' && entry.lines.map((line, i) => (
          <li key={i}><span><strong>{name(line.materialId)}</strong> {formatKg(line.grams)} kg</span>{'pricePerKg' in line && <span className="num">{money(lineValue(line))}</span>}</li>
        ))}
        {entry.kind === 'sale' && <li><span>Picked up by</span><strong>{entry.buyer}</strong></li>}
      </ul>
      <p className="balance">{entry.kind === 'deposit' ? 'Added to savings' : entry.kind === 'sale' ? 'Money received' : 'Amount'}
        <b>{money(entry.kind === 'deposit' ? entry.lines.reduce((sum, line) => sum + lineValue(line), 0) : entry.kind === 'sale' ? entry.received : entry.amount)}</b></p>
      {entry.voided ? <p className="error">Voided: {entry.voided.reason}</p> : voiding ? (
        <form onSubmit={submit}>
          <p>The entry stays in the book, crossed out, and stops counting.</p>
          <label>Reason <input value={reason} autoFocus autoComplete="off" placeholder="Weight typed wrong" onChange={(e) => setReason(e.target.value)} /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="actions"><button className="primary">Void entry</button><button type="button" onClick={() => setVoiding(false)}>Keep it</button></div>
        </form>
      ) : <div className="actions"><button className="danger" onClick={() => setVoiding(true)}>Void this entry</button></div>}
    </Sheet>
  )
}
