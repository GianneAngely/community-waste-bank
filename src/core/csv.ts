import { depositValue } from './ledger'
import { minorDigits } from './money'
import type { PeriodReport } from './reports'
import type { Book } from './types'

/** Quotes a cell and stops spreadsheets from running text such as "=1+1" as a formula. */
export function cell(value: string | number): string {
  if (typeof value === 'number') return String(value)
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

const toCsv = (rows: (string | number)[][]) => rows.map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n'
const kg = (grams = 0) => grams / 1000

/** One row per material per month, ready to paste into a local government form. */
export function reportCsv(book: Book, months: string[], reports: PeriodReport[]): string {
  const rows: (string | number)[][] = [['month', 'material', 'collected_kg', 'sent_to_recyclers_kg']]
  months.forEach((month, i) => {
    for (const material of book.materials) {
      const collected = reports[i].collected.get(material.id)
      const sent = reports[i].sent.get(material.id)
      if (collected || sent) rows.push([month, material.name, kg(collected), kg(sent)])
    }
  })
  return toCsv(rows)
}

/** The full ledger, one row per line, including voided entries and their reasons. */
export function ledgerCsv(book: Book): string {
  const household = new Map(book.households.map((h) => [h.id, h.name]))
  const material = new Map(book.materials.map((m) => [m.id, m.name]))
  const money = (minor: number) => minor / 10 ** minorDigits(book.settings.currency)
  const rows: (string | number)[][] = [
    ['date', 'type', 'household_or_buyer', 'material', 'kg', `entry_total_${book.settings.currency}`, 'voided_reason'],
  ]
  for (const entry of book.entries) {
    const reason = entry.voided?.reason ?? ''
    if (entry.kind === 'withdrawal') {
      rows.push([entry.date, entry.kind, household.get(entry.householdId) ?? '', '', '', money(entry.amount), reason])
      continue
    }
    const who = entry.kind === 'deposit' ? household.get(entry.householdId) ?? '' : entry.buyer
    const value = entry.kind === 'deposit' ? depositValue(entry) : entry.received
    // The entry total sits on its first line only, so a column sum stays correct.
    entry.lines.forEach((line, i) =>
      rows.push([entry.date, entry.kind, who, material.get(line.materialId) ?? '', kg(line.grams), i ? '' : money(value), reason]))
  }
  return toCsv(rows)
}
