// Weights are whole grams and money is whole minor units (cents, or the
// currency itself where it has no decimals), so no balance ever depends on float rounding.

export interface Household {
  id: string
  name: string
  /** House number, block or lane: whatever the community uses to find the house. */
  address: string
  phone?: string
  joined: string // YYYY-MM-DD
  left?: string // YYYY-MM-DD, set when a household stops being a member
}

export interface Material {
  id: string
  name: string
  color: string
  pricePerKg: number // minor units
  hidden?: boolean
}

export interface DepositLine {
  materialId: string
  grams: number
  /** Copied from the price list on the day, so later price changes never touch old balances. */
  pricePerKg: number
}

export interface SaleLine {
  materialId: string
  grams: number
}

interface EntryBase {
  id: string
  date: string // YYYY-MM-DD, the day it happened
  createdAt: number // when it was written down, used to order entries within a day
  voided?: { at: number; reason: string }
}

/** A household hands in sorted material and is credited for it. */
export interface Deposit extends EntryBase {
  kind: 'deposit'
  householdId: string
  lines: DepositLine[]
}

/** A household takes savings out. */
export interface Withdrawal extends EntryBase {
  kind: 'withdrawal'
  householdId: string
  amount: number
}

/** Stored material leaves for a recycler or collector. */
export interface Sale extends EntryBase {
  kind: 'sale'
  buyer: string
  lines: SaleLine[]
  received: number
}

export type Entry = Deposit | Withdrawal | Sale

export interface Settings {
  community: string
  currency: string
  isSample: boolean
  lastBackupAt?: number
}

export interface Book {
  settings: Settings
  households: Household[]
  materials: Material[]
  entries: Entry[]
}
