import { useState } from 'react'
import { fromBackup, toBackup } from '../core/backup'
import { ledgerCsv } from '../core/csv'
import { CURRENCIES, moneyToInput, parseMoney } from '../core/money'
import type { Book, Material } from '../core/types'
import { Icon } from '../Icon'
import { Bar, InstallRow, leaveTo, Sheet, StartOver } from '../shell'
import { download, newId, today, useApp } from '../ui'

const SPARE_COLORS = ['#a05fb0', '#d0597a', '#4a6fd0', '#3f8f86', '#c27a1e', '#5b6470']

export function Settings() {
  const { book, save, say, money } = useApp()
  const { settings } = book
  const [open, setOpen] = useState<'name' | 'currency' | 'new' | 'erase' | Material>()
  const [restoring, setRestoring] = useState<{ book: Book; name: string }>()
  const [problem, setProblem] = useState('')
  const close = () => setOpen(undefined)

  const backup = async () => {
    const next = { ...book, settings: { ...settings, lastBackupAt: Date.now() } }
    download(`waste-bank-backup-${today()}.json`, toBackup(next), 'application/json')
    await save(next).catch(() => undefined)
  }
  const choose = async (file?: File) => {
    if (!file) return
    setProblem('')
    try {
      setRestoring({ book: fromBackup(await file.text()), name: file.name })
    } catch (problem) {
      setProblem((problem as Error).message)
    }
  }
  const use = (material: Material, on: boolean) =>
    save({ ...book, materials: book.materials.map((m) => (m.id === material.id ? { ...m, hidden: !on } : m)) }).catch(() => say('This device could not save the change. Try again.'))

  return (
    <>
      <Bar title="Settings" back="#/more" />
      <div className="page split">
        <div>
          <section className="group">
            <h2>Waste bank</h2>
            <ul className="rows">
              <li><button className="row" onClick={() => setOpen('name')}><span><strong>Name</strong></span><span className="value">{settings.community || 'Not set'}</span><Icon name="next" /></button></li>
              <li>{book.entries.length
                ? <div className="row"><span><strong>Currency</strong><small>Fixed once the book has entries</small></span><span className="value">{settings.currency}</span></div>
                : <button className="row" onClick={() => setOpen('currency')}><span><strong>Currency</strong></span><span className="value">{settings.currency}</span><Icon name="next" /></button>}</li>
            </ul>
          </section>
          <section className="group">
            <h2>Materials and prices</h2>
            <ul className="rows">
              {book.materials.map((m) => (
                <li key={m.id} className="switch-row">
                  <button className="row" onClick={() => setOpen(m)}><span><strong>{m.name}</strong><small>{m.pricePerKg ? `${money(m.pricePerKg)} per kg` : 'No price yet'}</small></span><Icon name="next" /></button>
                  <input type="checkbox" role="switch" aria-label={`Accept ${m.name}`} checked={!m.hidden} onChange={(e) => use(m, e.target.checked)} />
                </li>
              ))}
              <li><button className="row" onClick={() => setOpen('new')}><Icon name="plus" /><span><strong>Add a material</strong></span></button></li>
            </ul>
            <p className="hint">A new price applies from the next deposit. Switched off means no longer accepted.</p>
          </section>
        </div>
        <div>
          <section className="group">
            <h2>Backup</h2>
            <ul className="rows">
              <li><button className="row" onClick={backup}><Icon name="save" /><span><strong>Save a backup</strong><small>{settings.lastBackupAt
                ? `Last one ${new Date(settings.lastBackupAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`
                : 'None saved yet'}</small></span></button></li>
              <li><label className="row file"><Icon name="restore" /><span><strong>Restore a backup</strong><small>Replaces the book on this device</small></span>
                <input type="file" accept=".json,application/json" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = '' }} /></label></li>
              <li><button className="row" onClick={() => download(`waste-bank-ledger-${today()}.csv`, ledgerCsv(book), 'text/csv')}><Icon name="reports" /><span><strong>Download the full ledger</strong><small>Every entry, as CSV</small></span></button></li>
            </ul>
            {problem && <p className="error" role="alert" ref={(line) => { line?.scrollIntoView({ block: 'center' }) }}>{problem}</p>}
            <p className="hint">The book lives only on this device. Save a backup after each weighing day and keep it somewhere else.</p>
          </section>
          <div className="wide-only"><InstallRow /></div>
          <section className="group">
            <ul className="rows">
              <li><button className="row danger-row" onClick={() => setOpen('erase')}><span><strong>{settings.isSample ? 'Start your own book' : 'Erase this book'}</strong></span></button></li>
            </ul>
          </section>
        </div>
      </div>
      {(open === 'name' || open === 'currency') && <BankForm part={open} onClose={close} />}
      {(open === 'new' || typeof open === 'object') && <MaterialForm material={open === 'new' ? undefined : open} onClose={close} />}
      {open === 'erase' && <StartOver onClose={close} />}
      {restoring && (
        <Sheet title="Replace the current book?" onClose={() => setRestoring(undefined)}>
          <p>Households in {restoring.name}: {restoring.book.households.length}. Entries: {restoring.book.entries.length}. It replaces everything now on this device.</p>
          <div className="actions">
            <button className="primary" onClick={() => save(restoring.book).then(() => { say('Backup restored'); leaveTo('#/overview') }, () => { setRestoring(undefined); setProblem('This device could not save the backup. Try again.') })}>Replace the book</button>
            <button onClick={() => setRestoring(undefined)}>Cancel</button>
          </div>
        </Sheet>
      )}
    </>
  )
}

function BankForm({ part, onClose }: { part: 'name' | 'currency'; onClose: () => void }) {
  const { book, save, say } = useApp()
  const [community, setCommunity] = useState(book.settings.community)
  const [currency, setCurrency] = useState(book.settings.currency)
  const [error, setError] = useState('')
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    // A price of 3,000 stays 3,000 in the new currency, however many decimals that one has.
    const materials = book.materials.map((m) => ({ ...m, pricePerKg: parseMoney(moneyToInput(m.pricePerKg, book.settings.currency), currency) ?? 0 }))
    save({ ...book, settings: { ...book.settings, community: community.trim(), currency }, materials })
      .then(() => { say('Settings saved'); onClose() }, () => setError('This device could not save the settings. Try again.'))
  }
  return (
    <Sheet title={part === 'name' ? 'Name of the waste bank' : 'Currency'} onClose={onClose}>
      <form onSubmit={submit}>
        {part === 'name'
          ? <label>Name <input data-first value={community} autoComplete="off" onChange={(e) => setCommunity(e.target.value)} placeholder="Community Waste Bank" /></label>
          : <label>Currency <select data-first value={currency} onChange={(e) => setCurrency(e.target.value)}>{CURRENCIES.map((code) => <option key={code}>{code}</option>)}</select></label>}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions"><button className="primary">Save</button></div>
      </form>
    </Sheet>
  )
}

function MaterialForm({ material, onClose }: { material?: Material; onClose: () => void }) {
  const { book, save, say } = useApp(), { currency } = book.settings
  const [name, setName] = useState(material?.name ?? '')
  const [price, setPrice] = useState(material ? moneyToInput(material.pricePerKg, currency) : '')
  const [error, setError] = useState('')
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    const pricePerKg = parseMoney(price || '0', currency)
    if (!name.trim()) return setError('Every material needs a name.')
    if (pricePerKg === null) return setError('Type the price as a plain number, without thousand separators.')
    const next = { ...(material ?? { id: newId(), color: SPARE_COLORS[book.materials.length % SPARE_COLORS.length] }), name: name.trim(), pricePerKg }
    save({ ...book, materials: material ? book.materials.map((m) => (m.id === next.id ? next : m)) : [...book.materials, next] })
      .then(() => { say(`${next.name} saved`); onClose() }, () => setError('This device could not save the material. Try again.'))
  }
  return (
    <Sheet title={material ? material.name : 'Add a material'} onClose={onClose}>
      <form onSubmit={submit}>
        <label>Name <input data-first={material ? undefined : true} value={name} autoComplete="off" onChange={(e) => setName(e.target.value)} /></label>
        <label>Price per kg, {currency} <input data-first className="large" inputMode="decimal" autoComplete="off" placeholder="0" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions"><button className="primary">Save material</button></div>
      </form>
    </Sheet>
  )
}
