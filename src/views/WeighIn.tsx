import { useEffect, useMemo, useRef, useState } from 'react'
import { addEntry, balances, depositValue, lineValue } from '../core/ledger'
import { formatKg, parseKg } from '../core/money'
import type { Deposit, DepositLine } from '../core/types'
import { Icon } from '../Icon'
import { Bar, Sheet } from '../shell'
import { dialMax } from '../studio/dial'
import { Scene } from '../studio/Scene'
import { explain, newId, showDate, today, useApp } from '../ui'
import { HouseholdForm } from './Passbooks'

interface Draft { who: string; date: string; lines: DepositLine[] }
const blank = (who = ''): Draft => ({ who, date: today(), lines: [] })

// Leaving this screen halfway keeps what was already weighed.
let unfinished: Draft | undefined

export function WeighIn({ householdId }: { householdId?: string }) {
  const { book, save, money } = useApp()
  const members = useMemo(() => book.households.filter((h) => !h.left), [book.households])
  const materials = book.materials.filter((m) => !m.hidden)
  const [draft, setDraft] = useState<Draft>(() => (unfinished?.lines.length ? unfinished : blank(householdId)))
  const { who, date, lines } = draft
  const [materialId, setMaterialId] = useState(materials[0]?.id ?? '')
  const [weight, setWeight] = useState('')
  const [error, setError] = useState('')
  const [receipt, setReceipt] = useState<{ deposit: Deposit; balance: number }>()
  const [saving, setSaving] = useState(false)
  const [sheet, setSheet] = useState<'choose' | 'add' | 'resume' | undefined>(
    householdId && unfinished?.lines.length && unfinished.who !== householdId ? 'resume' : undefined)
  const input = useRef<HTMLInputElement>(null), listed = useRef<HTMLUListElement>(null)
  useEffect(() => { unfinished = draft }, [draft])
  useEffect(() => { if (lines.length) listed.current?.scrollTo({ top: listed.current.scrollHeight, left: listed.current.scrollWidth, behavior: 'smooth' }) }, [lines.length])
  const change = (part: Partial<Draft>) => setDraft((old) => ({ ...old, ...part }))

  const material = materials.find((m) => m.id === materialId)
  const grams = parseKg(weight) ?? 0
  // Over a tonne is a typing mistake, so the scale stays where it is.
  const shown = grams > 1_000_000 ? 0 : grams
  const nameOf = (id: string) => book.materials.find((m) => m.id === id)!
  const household = book.households.find((h) => h.id === who)
  const total = lines.reduce((sum, line) => sum + lineValue(line), 0)

  if (!members.length)
    return (
      <section className="studio overview">
        <Bar title="Weigh in" back="#/overview" close />
        <Scene still="weigh-in" motion={{ sack: 'empty', black: [0, 0], max: 10_000 }} />
        <div className="words">
          <h2 className="big">Add a household first</h2>
          <p>Deposits go into a household's passbook, so the book needs at least one.</p>
          <button className="primary go" onClick={() => setSheet('add')}>Add household</button>
        </div>
        {sheet && <HouseholdForm onClose={() => setSheet(undefined)} onSaved={(who) => change({ who })} />}
      </section>
    )

  const type = (text: string) => {
    setError('')
    setWeight(text.replace(',', '.').replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1').slice(0, 7))
  }
  const add = (event?: React.FormEvent) => {
    event?.preventDefault()
    if (!grams || !material) return setError('Enter the weight in kilograms, for example 2.5.')
    if (grams > 1_000_000) return setError('That is over 1,000 kg. Check the weight.')
    change({ lines: [...lines, { materialId, grams, pricePerKg: material.pricePerKg }] })
    type('')
    input.current?.focus()
  }

  const submit = async () => {
    if (grams) return setError('This weight is not on the list yet. Add it or clear it.')
    if (!household) return setSheet('choose')
    const deposit: Deposit = { id: newId(), createdAt: Date.now(), date, kind: 'deposit', householdId: who, lines }
    const result = addEntry(book, deposit)
    if (result.problem) return setError(explain(result.problem, book))
    setSaving(true)
    try {
      await save({ ...book, entries: result.entries })
      setReceipt({ deposit, balance: balances(result.entries).get(who)! })
      setDraft(blank())
      type('')
    } catch {
      setError('This device could not save the deposit. Free some storage and press save again.')
    } finally {
      setSaving(false)
    }
  }

  const scene = (
    <Scene still="weigh-in" turn={receipt ? 'saved' : `${shown} ${shown && materialId}`}
      motion={{ sack: 'live', black: [0, receipt ? 0 : shown], max: dialMax(receipt ? 0 : shown), material: materialId }} />
  )

  if (receipt) {
    const paid = book.households.find((h) => h.id === receipt.deposit.householdId)!
    return (
      <div className="studio weigh saved">
        <Bar title="Weigh in" back="#/overview" close />
        {scene}
        <section className="done">
          <p className="chip"><Icon name="done" />Saved</p>
          <h2><b>{money(depositValue(receipt.deposit))}</b> added for {paid.name}</h2>
        </section>
        <section className="slip">
          <h3>Deposit of {showDate(receipt.deposit.date)}</h3>
          <ul className="receipt">
            {receipt.deposit.lines.map((line, i) => (
              <li key={i}><span><strong>{nameOf(line.materialId).name}</strong> {formatKg(line.grams)} kg</span><span className="num">{money(lineValue(line))}</span></li>
            ))}
          </ul>
          <p className="balance">Savings now <b>{money(receipt.balance)}</b></p>
          <button className="primary go" autoFocus onClick={() => setReceipt(undefined)}>Next household</button>
          <a className="button wide" href={`#/passbooks/${paid.id}`}>Open passbook</a>
        </section>
      </div>
    )
  }

  // The pad types into the same field a keyboard does, and never takes the focus from it.
  const press = (key: string) => () => type(key === 'erase' ? weight.slice(0, -1) : key === '.' && !weight ? '0.' : weight + key)
  const pad = (key: string, label: React.ReactNode = key, name?: string) => (
    <button key={key} type="button" tabIndex={-1} aria-label={name} onPointerDown={(e) => e.preventDefault()} onClick={press(key)}>{label}</button>
  )

  return (
    <div className="studio weigh" onKeyDown={(e) => {
      // A number typed anywhere on this screen is a weight.
      if (/^[\d.,]$/.test(e.key) && !(e.target as Element).closest('dialog, .date') && e.target !== input.current && !e.metaKey && !e.ctrlKey) input.current?.focus()
    }}>
      <Bar title="Weigh in" back="#/overview" close />
      {scene}
      <div className="whom">
        <button type="button" className="field" onClick={() => setSheet('choose')}>
          <span className="sr">Household: </span>{household ? <span><strong>{household.name}</strong><small>{household.address}</small></span> : <span>Choose a household</span>}<Icon name="next" />
        </button>
        <input className="date" type="date" aria-label="Date of the deposit" value={date} max={today()} required onChange={(e) => change({ date: e.target.value || today() })} />
      </div>
      <form className="bench" onSubmit={add}>
        <div className="reading">
          <label className="figure">
            <span className="sr">Weight in kg</span>
            <input ref={input} className="weight" inputMode="none" autoComplete="off" autoFocus placeholder="0.0" value={weight}
              style={{ '--digits': (weight.length || 3) - (weight.includes('.') || !weight ? 0.5 : 0) + 0.08 } as React.CSSProperties} onChange={(e) => type(e.target.value)} />
            <small aria-hidden="true">kg</small>
          </label>
          <p aria-live="polite">
            {material && (shown
              ? <><strong>{money(lineValue({ materialId, grams: shown, pricePerKg: material.pricePerKg }))}</strong> {material.name}</>
              : material.pricePerKg ? <>{money(material.pricePerKg)} per kg</> : <>No price yet</>)}
          </p>
        </div>
        <fieldset className={materials.length > 6 ? 'kinds many' : 'kinds'}>
          <legend className="sr">What is on the scale?</legend>
          {materials.map((m) => (
            <label key={m.id}>
              <input type="radio" name="material" checked={m.id === materialId} onChange={() => setMaterialId(m.id)} onClick={() => input.current?.focus()} />
              {m.name}
            </label>
          ))}
        </fieldset>
        <div className="pad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'].map((key) => pad(key))}
          {pad('erase', <Icon name="erase" />, 'Erase the last digit')}
          <button className="add" disabled={!grams}><span>Add<span className="long"> to list</span></span></button>
        </div>
      </form>
      <section className="slip" aria-label="This deposit">
        <h3 className="wide-only">{household ? `For ${household.name}` : 'This deposit'}</h3>
        <ul ref={listed} className="listed">
          {lines.map((line, i) => (
            <li key={i}>
              <span><strong>{nameOf(line.materialId).name}</strong> {formatKg(line.grams)}{'\u00a0'}kg</span>
              <span className="num wide-only">{money(lineValue(line))}</span>
              <button type="button" className="icon-button" onClick={() => change({ lines: lines.filter((_, at) => at !== i) })}
                aria-label={`Remove ${nameOf(line.materialId).name}, ${formatKg(line.grams)} kg`}><Icon name="close" /></button>
            </li>
          ))}
          {!lines.length && <li className="hint">Each material you add is listed here.</li>}
        </ul>
        <p className="balance wide-only">Added to savings <b>{money(total)}</b></p>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary go" onClick={submit} disabled={!lines.length || saving}><span>Save deposit{lines.length > 0 && <span className="phone-only">, {money(total)}</span>}</span></button>
      </section>

      {sheet === 'choose' && <Choose onClose={() => setSheet(undefined)} onAdd={() => setSheet('add')} onChoose={(who) => { change({ who }); setSheet(undefined) }} />}
      {sheet === 'add' && <HouseholdForm onClose={() => setSheet(undefined)} onSaved={(who) => change({ who })} />}
      {sheet === 'resume' && (
        <Sheet title="Finish the last deposit?" onClose={() => setSheet(undefined)}>
          <p>{household ? `${household.name} has` : 'There are'} {lines.length} weighed {lines.length === 1 ? 'material' : 'materials'} that {lines.length === 1 ? 'is' : 'are'} not saved yet.</p>
          <div className="actions">
            <button className="primary" onClick={() => setSheet(undefined)}>Finish it</button>
            <button onClick={() => { setDraft(blank(householdId)); setSheet(undefined) }}>Discard it and start new</button>
          </div>
        </Sheet>
      )}
    </div>
  )
}

function Choose({ onClose, onAdd, onChoose }: { onClose: () => void; onAdd: () => void; onChoose: (id: string) => void }) {
  const { book } = useApp()
  const [query, setQuery] = useState('')
  const found = book.households.filter((h) => !h.left && `${h.name} ${h.address}`.toLowerCase().includes(query.toLowerCase().trim()))
  return (
    <Sheet title="Choose a household" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (query.trim() && found.length) onChoose(found[0].id) }}>
        <div className="search"><Icon name="search" /><input type="search" data-first aria-label="Find a household" placeholder="Name or address" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
      </form>
      <ul className="rows tall">
        {found.map((h) => <li key={h.id}><button className="row" onClick={() => onChoose(h.id)}><span><strong>{h.name}</strong><small>{h.address}</small></span></button></li>)}
        {!found.length && <li className="hint">No household matches "{query}".</li>}
      </ul>
      <div className="actions"><button onClick={onAdd}><Icon name="plus" />Add household</button></div>
    </Sheet>
  )
}
