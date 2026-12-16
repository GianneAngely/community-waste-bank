import { useMemo, useRef, useState } from 'react'
import { addEntry, balances, depositValue, lineValue } from '../core/ledger'
import { formatKg, parseKg } from '../core/money'
import type { Deposit, DepositLine } from '../core/types'
import { explain, newId, showDate, today, useApp } from '../ui'
import { Block, Pan } from './Material'
import { Scale } from './Scale'

export function WeighIn({ householdId }: { householdId?: string }) {
  const { book, save, money } = useApp()
  const members = useMemo(() => book.households.filter((h) => !h.left), [book.households])
  const materials = book.materials.filter((m) => !m.hidden)
  const [who, setWho] = useState(householdId ?? '')
  const [date, setDate] = useState(today)
  const [materialId, setMaterialId] = useState(materials[0]?.id ?? '')
  const [weight, setWeight] = useState('')
  const [lines, setLines] = useState<DepositLine[]>([])
  const [error, setError] = useState('')
  const [receipt, setReceipt] = useState<{ deposit: Deposit; balance: number }>()
  const [saving, setSaving] = useState(false)
  const weightInput = useRef<HTMLInputElement>(null)

  const material = materials.find((m) => m.id === materialId)
  const grams = parseKg(weight)
  const nameOf = (id: string) => book.materials.find((m) => m.id === id)!

  if (!members.length)
    return (
      <section className="empty">
        <h1>Add a household first</h1>
        <p>Deposits go into a household's passbook, so the book needs at least one.</p>
        <a className="button primary" href="#/passbooks">Add households</a>
      </section>
    )

  if (receipt) {
    const household = book.households.find((h) => h.id === receipt.deposit.householdId)!
    return (
      <section className="receipt">
        <p className="stamp">Saved</p>
        <h1>{money(depositValue(receipt.deposit))} added for {household.name}</h1>
        <ul>
          {receipt.deposit.lines.map((line, i) => (
            <li key={i}>
              <Block id={line.materialId} color={nameOf(line.materialId).color} /> {nameOf(line.materialId).name}
              <span className="num">{formatKg(line.grams)} kg</span>
              <span className="num">{money(lineValue(line))}</span>
            </li>
          ))}
        </ul>
        <p className="balance">Savings now <b>{money(receipt.balance)}</b></p>
        <div className="actions">
          <button className="primary" autoFocus onClick={() => setReceipt(undefined)}>Next household</button>
          <a className="button" href={`#/passbooks/${household.id}`}>Open passbook</a>
        </div>
      </section>
    )
  }

  const add = (event: React.FormEvent) => {
    event.preventDefault()
    if (!grams || !material) return setError('Type the weight in kilograms, for example 2.5.')
    if (grams > 1_000_000) return setError('That is over 1,000 kg. Check the weight.')
    setError('')
    setLines([...lines, { materialId, grams, pricePerKg: material.pricePerKg }])
    setWeight('')
    weightInput.current?.focus()
  }

  const submit = async () => {
    if (!who) return setError('Choose the household first.')
    if (weight.trim()) return setError('You typed a weight that is not on the list yet. Add it or clear it.')
    const deposit: Deposit = { id: newId(), createdAt: Date.now(), date, kind: 'deposit', householdId: who, lines }
    const result = addEntry(book, deposit)
    if (result.problem) return setError(explain(result.problem, book))
    setSaving(true)
    try {
      await save({ ...book, entries: result.entries })
      setReceipt({ deposit, balance: balances(result.entries).get(who)! })
      setLines([])
      setWho('')
      setError('')
    } catch {
      setError('This device could not save the deposit. Free some storage and press save again.')
    } finally {
      setSaving(false)
    }
  }

  const total = lines.reduce((sum, line) => sum + lineValue(line), 0)

  return (
    <div className="weigh">
      <form className="bench" onSubmit={add}>
        <fieldset className="sacks">
          <legend>What is on the scale?</legend>
          {materials.map((m) => (
            <label key={m.id}>
              <input type="radio" name="material" checked={m.id === materialId}
                onChange={() => { setMaterialId(m.id); weightInput.current?.focus() }} />
              <Block id={m.id} color={m.color} />
              <strong>{m.name}</strong>
              <span>{m.pricePerKg ? `${money(m.pricePerKg)} per kg` : 'No price yet'}</span>
            </label>
          ))}
        </fieldset>
        <div className="machine">
          <Pan id={materialId} color={material?.color ?? '#4c5c76'} />
          <div className="body">
            <Scale grams={grams ?? 0} color={material?.color ?? '#10223f'} />
            <div className="weight-row">
              <label>
                Weight in kg
                <input ref={weightInput} className="weight" inputMode="decimal" autoComplete="off" placeholder="0.0"
                  value={weight} onChange={(e) => setWeight(e.target.value)} />
              </label>
              <button type="submit">Add to list</button>
            </div>
          </div>
        </div>
      </form>

      <section className="slip">
        <h1>Weigh in</h1>
        <label>
          Household
          <select value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="">Choose a household</option>
            {members.map((h) => <option key={h.id} value={h.id}>{h.name}, {h.address}</option>)}
          </select>
        </label>
        <label>
          Date
          <input type="date" value={date} max={today()} required onChange={(e) => setDate(e.target.value || today())} />
        </label>
        <ul>
          {lines.map((line, i) => (
            <li key={i}>
              <Block id={line.materialId} color={nameOf(line.materialId).color} />
              <span><strong>{nameOf(line.materialId).name}</strong> {formatKg(line.grams)} kg</span>
              <span className="num">{money(lineValue(line))}</span>
              <button type="button" className="quiet" onClick={() => setLines(lines.filter((_, at) => at !== i))}
                aria-label={`Remove ${nameOf(line.materialId).name}, ${formatKg(line.grams)} kg`}>Remove</button>
            </li>
          ))}
          {!lines.length && <li className="hint">Weigh one material at a time. Each one you add is listed here.</li>}
        </ul>
        <p className="balance">Credit for {showDate(date)} <b>{money(total)}</b></p>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary wide" onClick={submit} disabled={!lines.length || saving}>Save deposit</button>
      </section>
    </div>
  )
}
