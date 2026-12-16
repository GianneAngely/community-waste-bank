import type { Book, Deposit, DepositLine, Entry } from './types'

export const lineValue = (line: DepositLine) => Math.round((line.grams * line.pricePerKg) / 1000)

export const depositValue = (deposit: Deposit) =>
  deposit.lines.reduce((sum, line) => sum + lineValue(line), 0)

export const entryGrams = (entry: Entry) =>
  entry.kind === 'withdrawal' ? 0 : entry.lines.reduce((sum, line) => sum + line.grams, 0)

export const byTime = (a: Entry, b: Entry) =>
  a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt

export const active = (entries: Entry[]) => entries.filter((entry) => !entry.voided)

export interface PassbookRow {
  entry: Entry
  change: number
  balance: number
}

/** Every entry of one household, oldest first. Voided rows stay visible but count for nothing. */
export function passbook(entries: Entry[], householdId: string): PassbookRow[] {
  let balance = 0
  return entries
    .filter((entry) => entry.kind !== 'sale' && entry.householdId === householdId)
    .sort(byTime)
    .map((entry) => {
      const change = entry.voided || entry.kind === 'sale' ? 0
        : entry.kind === 'deposit' ? depositValue(entry) : -entry.amount
      balance += change
      return { entry, change, balance }
    })
}

export function balances(entries: Entry[]): Map<string, number> {
  const result = new Map<string, number>()
  for (const entry of active(entries)) {
    if (entry.kind === 'sale') continue
    const change = entry.kind === 'deposit' ? depositValue(entry) : -entry.amount
    result.set(entry.householdId, (result.get(entry.householdId) ?? 0) + change)
  }
  return result
}

/** Grams of each material still waiting at the waste bank. */
export function stock(entries: Entry[]): Map<string, number> {
  const result = new Map<string, number>()
  for (const entry of active(entries)) {
    if (entry.kind === 'withdrawal') continue
    const sign = entry.kind === 'deposit' ? 1 : -1
    for (const line of entry.lines) {
      result.set(line.materialId, (result.get(line.materialId) ?? 0) + sign * line.grams)
    }
  }
  return result
}

export type Problem =
  | { kind: 'overdrawn'; householdId: string; short: number; date: string }
  | { kind: 'oversold'; materialId: string; short: number; date: string }

/**
 * Replays the whole book in order and returns the first moment it stops making sense:
 * a household with negative savings, or more material sold than was ever stored.
 * Adding and voiding both go through this, so a correction cannot quietly break a balance.
 */
export function findProblem(entries: Entry[]): Problem | null {
  const savings = new Map<string, number>()
  const stored = new Map<string, number>()
  for (const entry of active(entries).sort(byTime)) {
    if (entry.kind === 'deposit') {
      savings.set(entry.householdId, (savings.get(entry.householdId) ?? 0) + depositValue(entry))
      for (const line of entry.lines) stored.set(line.materialId, (stored.get(line.materialId) ?? 0) + line.grams)
    } else if (entry.kind === 'withdrawal') {
      const left = (savings.get(entry.householdId) ?? 0) - entry.amount
      if (left < 0) return { kind: 'overdrawn', householdId: entry.householdId, short: -left, date: entry.date }
      savings.set(entry.householdId, left)
    } else {
      for (const line of entry.lines) {
        const left = (stored.get(line.materialId) ?? 0) - line.grams
        if (left < 0) return { kind: 'oversold', materialId: line.materialId, short: -left, date: entry.date }
        stored.set(line.materialId, left)
      }
    }
  }
  return null
}

export type Change = { entries: Entry[]; problem: null } | { entries: null; problem: Problem }

const checked = (entries: Entry[]): Change => {
  const problem = findProblem(entries)
  return problem ? { entries: null, problem } : { entries, problem: null }
}

export const addEntry = (book: Book, entry: Entry): Change => checked([...book.entries, entry])

export const voidEntry = (book: Book, id: string, reason: string, at: number): Change =>
  checked(book.entries.map((entry) => (entry.id === id ? { ...entry, voided: { at, reason } } : entry)))
