import { useState } from 'react'
import { fromBackup, toBackup } from '../core/backup'
import { ledgerCsv } from '../core/csv'
import { CURRENCIES, moneyToInput, parseMoney } from '../core/money'
import { emptyBook } from '../core/sample'
import type { Material } from '../core/types'
import { Dialog, download, newId, today, useApp } from '../ui'

const SPARE_COLORS = ['#a05fb0', '#d0597a', '#4a6fd0', '#3f8f86', '#c27a1e', '#5b6470']

export function Settings() {
  const { book, save, erase, say } = useApp()
  const { settings } = book
  const [community, setCommunity] = useState(settings.community)
  const [currency, setCurrency] = useState(settings.currency)
  const [rows, setRows] = useState(() => book.materials.map((m) => ({ ...m, price: moneyToInput(m.pricePerKg, settings.currency) })))
  const [error, setError] = useState('')
  const [restoring, setRestoring] = useState<{ book: typeof book; name: string }>()
  const [starting, setStarting] = useState(false)
  const [fileError, setFileError] = useState('')

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const materials: Material[] = []
    for (const { price, ...row } of rows) {
      const pricePerKg = parseMoney(price, currency)
      if (!row.name.trim()) return setError('Every material needs a name.')
      if (pricePerKg === null) return setError(`The price for ${row.name} is not a plain number.`)
      materials.push({ ...row, name: row.name.trim(), pricePerKg })
    }
    try {
      await save({ ...book, settings: { ...settings, community: community.trim(), currency }, materials })
      setError('')
      say('Settings saved. New prices apply from the next deposit.')
    } catch {
      setError('This device could not save the settings. Try again.')
    }
  }

  const backup = async () => {
    const next = { ...book, settings: { ...settings, lastBackupAt: Date.now() } }
    download(`waste-bank-backup-${today()}.json`, toBackup(next), 'application/json')
    await save(next).catch(() => undefined)
  }

  const choose = async (file?: File) => {
    if (!file) return
    setFileError('')
    try {
      setRestoring({ book: fromBackup(await file.text()), name: file.name })
    } catch (problem) {
      setFileError((problem as Error).message)
    }
  }

  return (
    <>
      <header className="band"><h1>Settings</h1></header>
      <div className="page split">
        <section>
          <form onSubmit={submit}>
            <h2>Community and prices</h2>
            <label>Waste bank name <input value={community} onChange={(e) => setCommunity(e.target.value)} placeholder="Community Waste Bank" /></label>
            <label>Currency
              <select value={currency} disabled={book.entries.length > 0} onChange={(e) => setCurrency(e.target.value)}>
                {CURRENCIES.map((code) => <option key={code}>{code}</option>)}
              </select>
              {book.entries.length > 0 && <span className="hint">Fixed once the book has entries, so saved amounts keep their meaning.</span>}
            </label>
            <table className="prices">
              <thead><tr><th>Material</th><th>Price per kg</th><th>In use</th></tr></thead>
              <tbody>
                {rows.map((row, i) => {
                  const set = (change: Partial<typeof row>) => setRows(rows.map((r, at) => (at === i ? { ...r, ...change } : r)))
                  return (
                    <tr key={row.id}>
                      <td><input aria-label={`Material ${i + 1}`} value={row.name} onChange={(e) => set({ name: e.target.value })} /></td>
                      <td><input aria-label={`Price of ${row.name} per kg`} inputMode="decimal" value={row.price} onChange={(e) => set({ price: e.target.value })} /></td>
                      <td><input type="checkbox" aria-label={`${row.name} in use`} checked={!row.hidden} onChange={(e) => set({ hidden: !e.target.checked })} /></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <button type="button" className="quiet" onClick={() =>
              setRows([...rows, { id: newId(), name: '', color: SPARE_COLORS[rows.length % SPARE_COLORS.length], pricePerKg: 0, price: '0' }])}>Add a material</button>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="primary">Save settings</button>
          </form>
        </section>
        <section>
          <h2>Backup</h2>
          <p>The book lives only on this device. Save a backup after each weighing day and keep it somewhere else.</p>
          <p className="hint">{settings.lastBackupAt
            ? `Last backup ${new Date(settings.lastBackupAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}.`
            : 'No backup saved yet.'}</p>
          <div className="actions">
            <button onClick={backup}>Save a backup</button>
            <label className="button file">Restore a backup
              <input type="file" accept=".json,application/json" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = '' }} />
            </label>
            <button onClick={() => download(`waste-bank-ledger-${today()}.csv`, ledgerCsv(book), 'text/csv')}>Download full ledger, CSV</button>
          </div>
          {fileError && <p className="error" role="alert">{fileError}</p>}
          <h2>{settings.isSample ? 'Start your own book' : 'Start over'}</h2>
          <p>{settings.isSample ? 'Removes the sample households and entries, and opens an empty book.' : 'Erases every household and entry on this device.'}</p>
          <button onClick={() => setStarting(true)}>{settings.isSample ? 'Start your own book' : 'Erase this book'}</button>
        </section>
      </div>
      {restoring && (
        <Dialog title="Replace the current book?" onClose={() => setRestoring(undefined)}>
          <p>Households in {restoring.name}: {restoring.book.households.length}. Entries: {restoring.book.entries.length}. It replaces everything now on this device.</p>
          <div className="actions">
            <button className="primary" onClick={() => save(restoring.book).then(() => { say('Backup restored'); location.hash = '#/overview' }, () => { setRestoring(undefined); setFileError('This device could not save the backup. Try again.') })}>Replace the book</button>
            <button onClick={() => setRestoring(undefined)}>Cancel</button>
          </div>
        </Dialog>
      )}
      {starting && (
        <Dialog title={settings.isSample ? 'Start your own book?' : 'Erase this book?'} onClose={() => setStarting(false)}>
          <p>{settings.isSample ? 'The sample data will be removed.' : 'This cannot be undone. Save a backup first if you may need these records.'}</p>
          <div className="actions">
            <button className="primary" onClick={() => settings.isSample
              ? save(emptyBook()).then(() => location.reload())
              : erase().then(() => { location.hash = '' })}>{settings.isSample ? 'Start your own book' : 'Erase this book'}</button>
            <button onClick={() => setStarting(false)}>Cancel</button>
          </div>
        </Dialog>
      )}
    </>
  )
}
