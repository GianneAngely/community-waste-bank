import { lineValue, stock } from './ledger'
import { addMonths, monthEnd } from './reports'
import type { Book, Entry, Material } from './types'

/** Prices are US cents for the sample book. A new book starts without prices. */
export const STARTER_MATERIALS: Material[] = [
  { id: 'pet', name: 'PET bottles', color: '#2fa8c7', pricePerKg: 30 },
  { id: 'cardboard', name: 'Cardboard', color: '#b98850', pricePerKg: 15 },
  { id: 'paper', name: 'Mixed paper', color: '#d9c64a', pricePerKg: 12 },
  { id: 'glass', name: 'Glass bottles', color: '#4f9a5b', pricePerKg: 4 },
  { id: 'cans', name: 'Aluminium cans', color: '#8f9bab', pricePerKg: 110 },
  { id: 'iron', name: 'Scrap iron', color: '#7a4a3a', pricePerKg: 40 },
]

export const emptyBook = (): Book => ({
  settings: { community: '', currency: 'USD', isSample: false },
  households: [],
  materials: STARTER_MATERIALS.map((material) => ({ ...material, pricePerKg: 0 })),
  entries: [],
})

// Small seeded generator, so the sample book is identical on every load and in tests.
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const NAMES = [
  'Maria', 'Ahmed', 'Grace', 'Wei', 'Lucas', 'Priya', 'Fatima', 'Daniel', 'Aiko', 'Kwame',
  'Sofia', 'Minh', 'Elena', 'Omar', 'Chloe', 'Rafael', 'Amina', 'Jonas', 'Siti', 'Mateo',
  'Zanele', 'Ivan', 'Leila', 'Noah', 'Ana', 'Kofi', 'Mei', 'Pedro', 'Ingrid', 'Arjun',
  'Nadia', 'Samuel', 'Lucia', 'Hassan', 'Emma', 'Tomas', 'Blessing', 'Jin', 'Carmen', 'David',
]
const INITIALS = 'ABDHKLMNPRSTW'
const TYPICAL_KG: Record<string, number> = { pet: 1.6, cardboard: 3.2, paper: 2.1, glass: 2.4, cans: 0.4, iron: 1.2 }

/** Invented data for trying the app: 40 made-up households and six months of weighing days. */
export function sampleBook(today: string): Book {
  const next = random(20261220)
  const materials = STARTER_MATERIALS.map((material) => ({ ...material }))
  const thisMonth = today.slice(0, 7)
  const months = [-5, -4, -3, -2, -1, 0].map((offset) => addMonths(thisMonth, offset))
  const households = NAMES.map((name, i) => ({
    id: `h${i + 1}`,
    name: `${name} ${INITIALS[(i * 5) % INITIALS.length]}.`,
    address: `House ${i + 1}`,
    // Membership grows over the first months, so participation has a story to show.
    joined: `${months[i < 24 ? 0 : i < 32 ? 1 : 2]}-01`,
  }))

  const entries: Entry[] = []
  const savings = new Map<string, number>()
  let clock = 1
  const base = () => ({ id: `s${clock}`, createdAt: clock++ })

  months.forEach((month, m) => {
    for (const day of ['05', '12', '19', '26']) {
      const date = `${month}-${day}`
      if (date > today) break
      for (const household of households) {
        if (household.joined > date || next() > 0.17 + m * 0.03) continue
        const picked = materials.filter(({ id }) => next() < (id === 'iron' ? 0.12 : id === 'cans' ? 0.35 : 0.5))
        if (!picked.length) picked.push(materials[0])
        const lines = picked.map(({ id, pricePerKg }) => ({
          materialId: id, pricePerKg,
          grams: Math.max(1, Math.round(TYPICAL_KG[id] * (0.5 + next()) * 10)) * 100,
        }))
        entries.push({ ...base(), kind: 'deposit', date, householdId: household.id, lines })
        const saved = (savings.get(household.id) ?? 0) + lines.reduce((sum, line) => sum + lineValue(line), 0)
        savings.set(household.id, saved)
        if (saved > 450 && next() < 0.5) {
          const amount = Math.floor((saved * 0.7) / 50) * 50
          entries.push({ ...base(), kind: 'withdrawal', date, householdId: household.id, amount })
          savings.set(household.id, saved - amount)
        }
      }
    }
    const pickup = monthEnd(month)
    if (pickup > today) return
    // A collector takes most of what is stored at the end of each month.
    const lines = [...stock(entries)]
      .map(([materialId, grams]) => ({ materialId, grams: Math.floor((grams * 0.85) / 1000) * 1000 }))
      .filter((line) => line.grams > 0)
    const received = lines.reduce((sum, line) =>
      sum + (line.grams / 1000) * materials.find((material) => material.id === line.materialId)!.pricePerKg * 1.25, 0)
    entries.push({ ...base(), kind: 'sale', date: pickup, buyer: 'Sample collector', lines, received: Math.round(received / 5) * 5 })
  })

  return { settings: { community: 'Sample Community Waste Bank', currency: 'USD', isSample: true }, households, materials, entries }
}
