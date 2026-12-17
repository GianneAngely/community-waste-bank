// Digits people actually use, which for some currencies differs from the ISO default.
const MINOR_DIGITS: Record<string, number> = {
  USD: 2, EUR: 2, GBP: 2, JPY: 0,
  BDT: 2, BRL: 2, COP: 0, GHS: 2, IDR: 0, INR: 2, KES: 2, MXN: 2, MYR: 2, NGN: 2, PHP: 2, PKR: 2, THB: 2, VND: 0, ZAR: 2,
}

export const CURRENCIES = Object.keys(MINOR_DIGITS)

export const minorDigits = (currency: string) => MINOR_DIGITS[currency] ?? 2

export function formatMoney(minor: number, currency: string): string {
  const digits = minorDigits(currency)
  return new Intl.NumberFormat('en', {
    style: 'currency', currency, currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: digits, maximumFractionDigits: digits,
  }).format(minor / 10 ** digits)
}

export function formatKg(grams: number, digits = 1): string {
  return (grams / 1000).toLocaleString('en', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

/** Reads a typed decimal. Accepts a comma or a dot, returns null for anything unclear. */
function parseDecimal(text: string, digits: number): number | null {
  const clean = text.trim().replace(',', '.')
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(clean)) return null
  const value = Math.round(Number(clean) * 10 ** digits)
  return Number.isSafeInteger(value) ? value : null
}

export const parseKg = (text: string) => parseDecimal(text, 3)
export const parseMoney = (text: string, currency: string) => parseDecimal(text, minorDigits(currency))

export const moneyToInput = (minor: number, currency: string) =>
  (minor / 10 ** minorDigits(currency)).toFixed(minorDigits(currency))
