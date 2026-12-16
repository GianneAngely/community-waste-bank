import { findProblem } from './ledger'
import { CURRENCIES } from './money'
import type { Book } from './types'

const FORMAT = 'community-waste-bank'

export const toBackup = (book: Book) => JSON.stringify({ format: FORMAT, version: 1, book }, null, 1)

const isText = (value: unknown): value is string => typeof value === 'string'
const isAmount = (value: unknown) => Number.isSafeInteger(value) && (value as number) >= 0
const isDate = (value: unknown) => isText(value) && /^\d{4}-\d{2}-\d{2}$/.test(value)

/** Reads a backup file. Throws a message the user can act on instead of loading a broken book. */
export function fromBackup(text: string): Book {
  let data: any
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('This file is not a backup. Choose a .json file saved from this app.')
  }
  if (data?.format !== FORMAT) throw new Error('This file is not a backup from this app.')
  if (data.version !== 1) throw new Error('This backup comes from a newer version of the app.')

  const book = data.book
  const damaged = new Error('This backup is damaged, so nothing was changed. Try an older backup.')
  try {
    const households = new Set(book.households.map((h: any) => h.id))
    const materials = new Set(book.materials.map((m: any) => m.id))
    const linesOk = (lines: any[], priced: boolean) => lines.length > 0 && lines.every((line) =>
      materials.has(line.materialId) && isAmount(line.grams) && (!priced || isAmount(line.pricePerKg)))
    const valid =
      isText(book.settings.community) && CURRENCIES.includes(book.settings.currency) &&
      book.households.every((h: any) => isText(h.id) && isText(h.name) && isText(h.address) && isDate(h.joined)) &&
      book.materials.every((m: any) => isText(m.id) && isText(m.name) && /^#[0-9a-f]{6}$/i.test(m.color) && isAmount(m.pricePerKg)) &&
      book.entries.every((e: any) => isText(e.id) && isDate(e.date) && Number.isFinite(e.createdAt) && (
        e.kind === 'deposit' ? households.has(e.householdId) && linesOk(e.lines, true)
        : e.kind === 'withdrawal' ? households.has(e.householdId) && isAmount(e.amount)
        : e.kind === 'sale' && isText(e.buyer) && isAmount(e.received) && linesOk(e.lines, false)))
    if (!valid || findProblem(book.entries)) throw damaged
  } catch {
    throw damaged
  }
  return book
}
