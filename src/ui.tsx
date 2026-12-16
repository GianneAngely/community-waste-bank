import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react'
import type { Problem } from './core/ledger'
import { formatKg, formatMoney } from './core/money'
import type { Book } from './core/types'

interface App {
  book: Book
  save: (next: Book) => Promise<void>
  erase: () => Promise<void>
  say: (message: string) => void
  money: (minor: number) => string
}

export const AppContext = createContext<App | null>(null)
export const useApp = () => useContext(AppContext)!

export function today(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

const utc = (date: string) => new Date(`${date}T00:00:00Z`)
export const showDate = (date: string) =>
  utc(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
export const showMonth = (month: string, style: 'long' | 'short' = 'long') =>
  utc(`${month}-01`).toLocaleDateString('en-GB', { month: style, ...(style === 'long' && { year: 'numeric' }), timeZone: 'UTC' })

/** Passbooks are numbered in the order households joined the book, which never changes. */
export const passbookNumber = (book: Book, id: string) =>
  String(book.households.findIndex((h) => h.id === id) + 1).padStart(4, '0')

export const newId = () => crypto.randomUUID()

export function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Turns a ledger problem into a sentence that says what happened and by how much. */
export function explain(problem: Problem, book: Book): string {
  if (problem.kind === 'overdrawn') {
    const household = book.households.find((h) => h.id === problem.householdId)
    return `${household?.name} would be ${formatMoney(problem.short, book.settings.currency)} short on ${showDate(problem.date)}. Nothing was saved.`
  }
  const material = book.materials.find((m) => m.id === problem.materialId)
  return `${material?.name} would be ${formatKg(problem.short)} kg short on ${showDate(problem.date)}. Nothing was saved.`
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title}>
      <h2>{title}</h2>
      {children}
    </dialog>
  )
}

export function Swatch({ color }: { color: string }) {
  return <i className="swatch" style={{ background: color }} aria-hidden="true" />
}

/** Foil stamp on every passbook: a scale over a stack of blocks. */
export function Emblem() {
  return (
    <svg className="emblem" viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="57" /><circle cx="60" cy="60" r="51" />
      <path d="M36 50a24 24 0 0 1 48 0zM60 50l10-15M60 26v5M42 32l3 4M78 32l-3 4" />
      <path className="solid" d="M51 56h18v10H51zM40 69h18v10H40zM62 69h18v10H62zM29 82h18v10H29zM51 82h18v10H51zM73 82h18v10H73z" />
    </svg>
  )
}
