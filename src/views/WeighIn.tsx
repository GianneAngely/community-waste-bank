import { useEffect, useMemo, useRef, useState } from 'react'
import { addEntry, balances, depositValue, lineValue } from '../core/ledger'
import { formatKg, parseKg } from '../core/money'
import type { Deposit, DepositLine } from '../core/types'
import { dialMax } from '../studio/dial'
import { Scene } from '../studio/Scene'
import type { Motion } from '../studio/scale'
import { explain, newId, showDate, today, useApp } from '../ui'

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
  const weightInput = useRef<HTMLInputElement>(null), number = useRef<HTMLSpanElement>(null), listed = useRef<HTMLUListElement>(null)
  useEffect(() => { listed.current?.scrollTo({ top: listed.current.scrollHeight }) }, [lines.length])
  // What lies on the scale. The weight counts up with the hand, and its value follows once the sack has landed.
  const [load, setLoad] = useState<{ turn: number; line?: DepositLine; sack: Motion['sack'] }>({ turn: 0, sack: 'empty' })
  const [landed, setLanded] = useState(0)

  const material = materials.find((m) => m.id === materialId)
  const grams = parseKg(weight)
  const nameOf = (id: string) => book.materials.find((m) => m.id === id)!

  if (!members.length)
    return (
      <section className="studio overview">
        <Scene still="weigh-in" motion={{ sack: 'empty', black: [0, 0], max: 10_000 }} />
        <div className="words">
          <h1 className="big">Add a household first</h1>
          <p>Deposits go into a household's passbook, so the book needs at least one.</p>
          <a className="button go" href="#/passbooks">Add households</a>
        </div>
      </section>
    )

  const add = (event: React.FormEvent) => {
    event.preventDefault()
    if (!grams || !material) return setError('Type the weight in kilograms, for example 2.5.')
    if (grams > 1_000_000) return setError('That is over 1,000 kg. Check the weight.')
    setError('')
    const line = { materialId, grams, pricePerKg: material.pricePerKg }
    setLines([...lines, line])
    setLoad({ turn: load.turn + 1, line, sack: load.line ? 'swap' : 'drop' })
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
      setLoad({ turn: load.turn + 1, sack: load.line ? 'leave' : 'empty' })
      setLines([])
      scrollTo(0, 0)
      setWho('')
      setError('')
    } catch {
      setError('This device could not save the deposit. Free some storage and press save again.')
    } finally {
      setSaving(false)
    }
  }

  const household = receipt && book.households.find((h) => h.id === receipt.deposit.householdId)!
  const list = (shown: DepositLine[], remove: boolean) => shown.map((line, i) => (
    <li key={i}>
      <span><strong>{nameOf(line.materialId).name}</strong> {formatKg(line.grams)} kg</span>
      <span className="num">{money(lineValue(line))}</span>
      {remove && <button type="button" className="quiet" onClick={() => setLines(lines.filter((_, at) => at !== i))}
        aria-label={`Remove ${nameOf(line.materialId).name}, ${formatKg(line.grams)} kg`}>Remove</button>}
    </li>
  ))

  return (
    <div className="studio weigh">
      <Scene still="weigh-in" turn={load.turn} motion={{
        sack: load.sack, black: [0, load.line?.grams ?? 0], max: dialMax(load.line?.grams ?? 0), material: load.line?.materialId, quick: true,
        onCount: (grams) => { if (number.current) number.current.textContent = formatKg(grams) },
        onLand: () => setLanded(load.turn),
      }} />
      {receipt && household ? (
        <section className="bench done">
          <p className="saved">Saved</p>
          <h1><b>{money(depositValue(receipt.deposit))}</b> added for {household.name}</h1>
          <div className="actions">
            <button className="primary" autoFocus onClick={() => setReceipt(undefined)}>Next household</button>
            <a className="button" href={`#/passbooks/${household.id}`}>Open passbook</a>
          </div>
        </section>
      ) : (
        <form className="bench" onSubmit={add}>
          <div className="reading">
            <span className="figure" aria-hidden="true"><span ref={number}>{formatKg(0)}</span> <small>kg</small></span>
            <div aria-live="polite">
              {load.line && landed === load.turn
                ? <span className="worth" key={load.turn}><span className="sr">{formatKg(load.line.grams)} kg, </span><strong>{money(lineValue(load.line))}</strong><span>{nameOf(load.line.materialId).name}</span></span>
                : !load.line && <span>The scale is empty.</span>}
            </div>
          </div>
          <fieldset>
            <legend>What is on the scale?</legend>
            <div className="kinds">
              {materials.map((m) => (
                <label key={m.id}>
                  <input type="radio" name="material" checked={m.id === materialId}
                    onChange={() => setMaterialId(m.id)} onClick={() => weightInput.current?.focus()} />
                  <strong>{m.name}</strong>
                  <span>{m.pricePerKg ? `${money(m.pricePerKg)} per kg` : 'No price yet'}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="weight-row">
            <label>
              Weight in kg
              <input ref={weightInput} className="weight" inputMode="decimal" autoComplete="off" placeholder="0.0"
                value={weight} onChange={(e) => setWeight(e.target.value)} />
            </label>
            <button type="submit">Add to list</button>
          </div>
        </form>
      )}

      {receipt ? (
        <section className="slip">
          <h2>Deposit of {showDate(receipt.deposit.date)}</h2>
          <ul>{list(receipt.deposit.lines, false)}</ul>
          <p className="balance">Savings now <b>{money(receipt.balance)}</b></p>
        </section>
      ) : (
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
          <ul ref={listed} tabIndex={-1}>
            {list(lines, true)}
            {!lines.length && <li className="hint">Weigh one material at a time. Each one you add is listed here.</li>}
          </ul>
          <p className="balance">Credit for {showDate(date)} <b>{money(lines.reduce((sum, line) => sum + lineValue(line), 0))}</b></p>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="primary wide" onClick={submit} disabled={!lines.length || saving}>Save deposit</button>
        </section>
      )}
    </div>
  )
}
