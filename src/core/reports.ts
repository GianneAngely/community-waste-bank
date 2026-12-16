import { active, depositValue } from './ledger'
import type { Book, Household } from './types'

export interface PeriodReport {
  from: string
  to: string
  collected: Map<string, number> // grams by material
  sent: Map<string, number> // grams by material
  collectedTotal: number
  sentTotal: number
  credited: number
  withdrawn: number
  received: number
  depositors: number
  members: number
  top: { household: Household; grams: number }[]
}

/** Last calendar day of a YYYY-MM month. */
export function monthEnd(month: string): string {
  const [year, number] = month.split('-').map(Number)
  return `${month}-${String(new Date(Date.UTC(year, number, 0)).getUTCDate()).padStart(2, '0')}`
}

export function addMonths(month: string, count: number): string {
  const [year, number] = month.split('-').map(Number)
  const index = year * 12 + number - 1 + count
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`
}

export const monthsEnding = (month: string, count: number) =>
  Array.from({ length: count }, (_, i) => addMonths(month, i - count + 1))

const add = (map: Map<string, number>, key: string, value: number) => map.set(key, (map.get(key) ?? 0) + value)
const total = (map: Map<string, number>) => [...map.values()].reduce((sum, value) => sum + value, 0)

export function periodReport(book: Book, firstMonth: string, lastMonth = firstMonth): PeriodReport {
  const from = `${firstMonth}-01`
  const to = monthEnd(lastMonth)
  const collected = new Map<string, number>()
  const sent = new Map<string, number>()
  const perHousehold = new Map<string, number>()
  let credited = 0, withdrawn = 0, received = 0

  for (const entry of active(book.entries)) {
    if (entry.date < from || entry.date > to) continue
    if (entry.kind === 'deposit') {
      credited += depositValue(entry)
      for (const line of entry.lines) {
        add(collected, line.materialId, line.grams)
        add(perHousehold, entry.householdId, line.grams)
      }
    } else if (entry.kind === 'withdrawal') {
      withdrawn += entry.amount
    } else {
      received += entry.received
      for (const line of entry.lines) add(sent, line.materialId, line.grams)
    }
  }

  const byId = new Map(book.households.map((household) => [household.id, household]))
  return {
    from, to, collected, sent, credited, withdrawn, received,
    collectedTotal: total(collected),
    sentTotal: total(sent),
    depositors: perHousehold.size,
    members: book.households.filter((h) => h.joined <= to && (!h.left || h.left >= from)).length,
    top: [...perHousehold]
      .map(([id, grams]) => ({ household: byId.get(id)!, grams }))
      .sort((a, b) => b.grams - a.grams)
      .slice(0, 5),
  }
}
