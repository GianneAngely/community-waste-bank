/** The next round number a dial could be made for. */
export const dialMax = (grams: number, least = 9) => {
  const kg = Math.max(grams / 1000, least), step = 10 ** Math.floor(Math.log10(kg))
  return [1, 2, 5, 10].map((n) => n * step).find((n) => n >= kg * 1.02)! * 1000
}
