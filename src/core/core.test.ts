import { describe, expect, it } from 'vitest'
import { fromBackup, toBackup } from './backup'
import { cell, ledgerCsv, reportCsv } from './csv'
import { addEntry, balances, depositValue, findProblem, passbook, stock, voidEntry } from './ledger'
import { CURRENCIES, formatMoney, minorDigits, moneyToInput, parseKg, parseMoney } from './money'
import { addMonths, monthEnd, monthsEnding, periodReport } from './reports'
import { emptyBook, sampleBook } from './sample'
import type { Book, Deposit, Entry, Sale, Withdrawal } from './types'

let clock = 0
const base = (date: string) => ({ id: `e${++clock}`, createdAt: clock, date })
const deposit = (date: string, householdId: string, grams: number, pricePerKg: number): Deposit =>
  ({ ...base(date), kind: 'deposit', householdId, lines: [{ materialId: 'pet', grams, pricePerKg }] })
const withdrawal = (date: string, householdId: string, amount: number): Withdrawal =>
  ({ ...base(date), kind: 'withdrawal', householdId, amount })
const sale = (date: string, grams: number): Sale =>
  ({ ...base(date), kind: 'sale', buyer: 'Collector', received: 1000, lines: [{ materialId: 'pet', grams }] })

const bookWith = (...entries: Entry[]): Book => ({
  ...emptyBook(),
  settings: { community: 'Test', currency: 'IDR', isSample: false },
  households: [
    { id: 'a', name: 'Ana', address: '1', joined: '2026-01-01' },
    { id: 'b', name: 'Ben', address: '2', joined: '2026-03-10' },
  ],
  entries,
})

describe('savings', () => {
  it('values a deposit at the price of its own day', () => {
    const book = bookWith(deposit('2026-01-05', 'a', 2500, 3000), deposit('2026-02-05', 'a', 2500, 4000))
    expect(balances(book.entries).get('a')).toBe(7500 + 10000)
  })

  it('rounds each line to whole minor units', () => {
    expect(depositValue(deposit('2026-01-05', 'a', 333, 1000))).toBe(333)
    expect(depositValue(deposit('2026-01-05', 'a', 100, 1255))).toBe(126)
  })

  it('refuses a withdrawal larger than the savings and says how much is missing', () => {
    const book = bookWith(deposit('2026-01-05', 'a', 1000, 3000))
    expect(addEntry(book, withdrawal('2026-01-06', 'a', 3001)).problem).toMatchObject({ kind: 'overdrawn', short: 1 })
    expect(addEntry(book, withdrawal('2026-01-06', 'a', 3000)).problem).toBeNull()
  })

  it('refuses a withdrawal dated before the deposit that would cover it', () => {
    const book = bookWith(deposit('2026-01-05', 'a', 1000, 3000))
    expect(addEntry(book, withdrawal('2026-01-04', 'a', 1000)).problem?.kind).toBe('overdrawn')
  })

  it('keeps voided entries in the passbook without counting them', () => {
    const wrong = deposit('2026-01-05', 'a', 9000, 3000)
    const book = bookWith(wrong, deposit('2026-01-05', 'a', 900, 3000))
    const { entries } = voidEntry(book, wrong.id, 'Typed 9 kg instead of 0.9 kg', 1)
    const rows = passbook(entries!, 'a')
    expect(rows).toHaveLength(2)
    expect(rows.map((row) => row.balance)).toEqual([0, 2700])
    expect(rows[0].entry.voided?.reason).toContain('0.9')
  })

  it('refuses to void a deposit that has already been withdrawn', () => {
    const first = deposit('2026-01-05', 'a', 1000, 3000)
    const book = bookWith(first, withdrawal('2026-01-06', 'a', 2000))
    expect(voidEntry(book, first.id, 'x', 1).problem).toMatchObject({ kind: 'overdrawn', short: 2000 })
  })
})

describe('stored material', () => {
  it('moves from stored to sent when sold', () => {
    const book = bookWith(deposit('2026-01-05', 'a', 5000, 1), sale('2026-01-31', 4000))
    expect(stock(book.entries).get('pet')).toBe(1000)
  })

  it('refuses to sell more than is stored', () => {
    const book = bookWith(deposit('2026-01-05', 'a', 5000, 1))
    expect(addEntry(book, sale('2026-01-31', 5100)).problem).toMatchObject({ kind: 'oversold', short: 100 })
  })
})

describe('reports', () => {
  it('counts only the chosen month, including its last day', () => {
    const book = bookWith(
      deposit('2026-01-31', 'a', 1000, 10), deposit('2026-02-01', 'a', 2000, 10),
      deposit('2026-02-28', 'a', 4000, 10), sale('2026-02-28', 3000), deposit('2026-03-01', 'a', 8000, 10))
    const report = periodReport(book, '2026-02')
    expect(report.collectedTotal).toBe(6000)
    expect(report.sentTotal).toBe(3000)
    expect(report.credited).toBe(60)
  })

  it('measures participation against households that were members at the time', () => {
    const book = bookWith(deposit('2026-02-05', 'a', 1000, 10), deposit('2026-02-12', 'a', 1000, 10))
    expect(periodReport(book, '2026-02')).toMatchObject({ depositors: 1, members: 1 })
    expect(periodReport(book, '2026-03')).toMatchObject({ depositors: 0, members: 2 })
  })

  it('handles month lengths and year ends', () => {
    expect(monthEnd('2028-02')).toBe('2028-02-29')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(monthsEnding('2026-02', 3)).toEqual(['2025-12', '2026-01', '2026-02'])
  })
})

describe('typed numbers', () => {
  it('accepts a comma or a dot and rejects unclear input', () => {
    expect(parseKg('2,5')).toBe(2500)
    expect(parseKg('2.5')).toBe(2500)
    for (const bad of ['', '-1', '1.000,5', 'abc', '1e3']) expect(parseKg(bad)).toBeNull()
  })

  it('respects currencies with and without decimals', () => {
    expect(parseMoney('12.50', 'THB')).toBe(1250)
    expect(formatMoney(1250, 'THB')).toContain('12.50')
    expect(formatMoney(12500, 'IDR')).toContain('12,500')
    expect(formatMoney(135, 'USD')).toBe('$1.35')
    expect(formatMoney(1250, 'JPY')).toBe('¥1,250')
  })

  it('reads back every price it shows, in every currency', () => {
    for (const currency of CURRENCIES)
      for (const minor of [0, 5, 30, 110, 1999, 123456]) expect(parseMoney(moneyToInput(minor, currency), currency)).toBe(minor)
    expect(minorDigits('EUR')).toBe(2)
  })
})

describe('export', () => {
  it('stops names from running as spreadsheet formulas', () => {
    expect(cell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
    expect(cell('Maria, house 3')).toBe('"Maria, house 3"')
  })

  it('writes the entry total once, so the column can be summed', () => {
    const two = deposit('2026-01-05', 'a', 1000, 3000)
    two.lines.push({ materialId: 'cardboard', grams: 1000, pricePerKg: 1000 })
    const rows = ledgerCsv(bookWith(two)).trim().split('\r\n')
    expect(rows[1]).toBe('2026-01-05,deposit,Ana,PET bottles,1,4000,')
    expect(rows[2]).toBe('2026-01-05,deposit,Ana,Cardboard,1,,')
  })

  it('writes cents as decimals', () => {
    const book = bookWith(deposit('2026-01-05', 'a', 2500, 30), withdrawal('2026-01-06', 'a', 5))
    book.settings.currency = 'USD'
    const rows = ledgerCsv(book).trim().split('\r\n')
    expect(rows[0]).toContain('entry_total_USD')
    expect(rows[1]).toBe('2026-01-05,deposit,Ana,PET bottles,2.5,0.75,')
    expect(rows[2]).toBe('2026-01-06,withdrawal,Ana,,,0.05,')
  })

  it('lists collected and sent weight by material', () => {
    const book = bookWith(deposit('2026-01-05', 'a', 5000, 1), sale('2026-01-31', 4000))
    expect(reportCsv(book, ['2026-01'], [periodReport(book, '2026-01')])).toContain('2026-01,PET bottles,5,4')
  })
})

describe('money with cents', () => {
  it('adds savings from rounded lines and never loses a cent', () => {
    const book = bookWith(deposit('2026-01-05', 'a', 2500, 30), deposit('2026-01-05', 'a', 1300, 4), deposit('2026-01-06', 'a', 400, 110))
    expect(balances(book.entries).get('a')).toBe(75 + 5 + 44)
    expect(periodReport(book, '2026-01').credited).toBe(124)
    expect(addEntry(book, withdrawal('2026-01-07', 'a', 125)).problem).toMatchObject({ kind: 'overdrawn', short: 1 })
    expect(addEntry(book, withdrawal('2026-01-07', 'a', 124)).problem).toBeNull()
  })
})

describe('backup', () => {
  it('restores exactly what was saved', () => {
    const book = sampleBook('2026-12-16')
    expect(fromBackup(toBackup(book))).toEqual(book)
  })

  it('still opens a book kept in rupiah', () => {
    const book = bookWith(deposit('2026-01-05', 'a', 2500, 3000))
    expect(fromBackup(toBackup(book))).toEqual(book)
  })

  it('rejects other files, unknown households and impossible balances', () => {
    expect(() => fromBackup('hello')).toThrow('not a backup')
    expect(() => fromBackup('{}')).toThrow('not a backup')
    expect(() => fromBackup(toBackup(bookWith(deposit('2026-01-05', 'ghost', 1, 1))))).toThrow('damaged')
    expect(() => fromBackup(toBackup(bookWith(withdrawal('2026-01-05', 'a', 1))))).toThrow('damaged')
  })
})

describe('sample book', () => {
  it('keeps the weights shown in the video', () => {
    const book = sampleBook('2026-12-18')
    const sent = book.entries.flatMap((entry) => (entry.kind === 'sale' ? entry.lines : [])).reduce((sum, line) => sum + line.grams, 0)
    expect(sent).toBe(740_000)
    expect([...stock(book.entries).values()].reduce((sum, grams) => sum + grams, 0)).toBe(178_300)
    expect(periodReport(book, '2026-12')).toMatchObject({ depositors: 21, members: 40 })
    expect(new Set(book.households.map((household) => household.name)).size).toBe(40)
  })

  it('is labelled, repeatable and internally consistent on any day', () => {
    for (const day of ['2026-12-16', '2027-01-01', '2028-02-29']) {
      const book = sampleBook(day)
      expect(book.settings.isSample).toBe(true)
      expect(book).toEqual(sampleBook(day))
      expect(findProblem(book.entries)).toBeNull()
      expect(book.entries.every((entry) => entry.date <= day)).toBe(true)
    }
  })
})
