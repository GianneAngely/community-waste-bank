// Works out how the sack hangs, once, so the app does not have to. Run it with:
//   npx esbuild tools/drape-sack.ts --bundle --platform=node --format=esm | node --input-type=module
import { writeFileSync } from 'node:fs'
import { random } from '../src/studio/random'

/** Lets a tube of cloth settle over a heap of round things, then keeps the shape it came to rest in. */
function drape() {
  const rnd = random(11), NU = 132, NV = 50, L = 3.9, RING = 1.66
  const balls: [number, number, number, number][] = [[0, 2.3, 0, 0.98]]
  for (let layer = 0; layer < 4; layer++)
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + layer * 0.5 + rnd() * 0.35, r = [1.08, 1.12, 1.02, 0.72][layer]
      balls.push([Math.cos(a) * r, 0.44 + layer * 0.6 + rnd() * 0.12, Math.sin(a) * r, 0.42 + rnd() * 0.17])
    }
  const count = NU * NV, at = new Float32Array(count * 3), old = new Float32Array(count * 3)
  for (let v = 0; v < NV; v++) for (let u = 0; u < NU; u++) {
    const i = (v * NU + u) * 3, a = (u / NU) * Math.PI * 2, s = (v / (NV - 1)) * L, r = s < 0.3 ? 1.2 + s * 1.6 : 1.68 + 0.05 * Math.sin(a * 9 + v * 0.1)
    at[i] = Math.cos(a) * r; at[i + 1] = 0.02 + Math.max(0, s - 0.12); at[i + 2] = Math.sin(a) * r
  }
  old.set(at)
  const du = (Math.PI * 2 * RING) / NU, dv = L / (NV - 1), links: [number, number, number, number][] = []
  const id = (u: number, v: number) => v * NU + ((u + NU) % NU)
  for (let v = 0; v < NV; v++) for (let u = 0; u < NU; u++) {
    links.push([id(u, v), id(u + 1, v), du * (v > NV - 9 ? 1.06 : 1), 1])
    if (v + 1 < NV) {
      links.push([id(u, v), id(u, v + 1), dv, 1])
      links.push([id(u, v), id(u + 1, v + 1), Math.hypot(du, dv), 0.35], [id(u + 1, v), id(u, v + 1), Math.hypot(du, dv), 0.35])
    }
    links.push([id(u, v), id(u + 2, v), du * 2, 0.12])
    if (v + 2 < NV) links.push([id(u, v), id(u, v + 2), dv * 2, 0.12])
  }
  for (let step = 0; step < 170; step++) {
    for (let i = 0; i < at.length; i++) {
      const move = (at[i] - old[i]) * 0.94
      old[i] = at[i]
      at[i] += move + (i % 3 === 1 ? -0.0016 : 0)
    }
    for (let pass = 0; pass < 4; pass++)
      for (const [a, b, rest, stiff] of links) {
        const i = a * 3, j = b * 3, x = at[j] - at[i], y = at[j + 1] - at[i + 1], z = at[j + 2] - at[i + 2]
        const d = Math.sqrt(x * x + y * y + z * z) || 1, k = ((d - rest) / d) * 0.5 * stiff
        at[i] += x * k; at[i + 1] += y * k; at[i + 2] += z * k
        at[j] -= x * k; at[j + 1] -= y * k; at[j + 2] -= z * k
      }
    // Somebody holds the mouth open while the sack fills, then lets go.
    if (step < 130) for (let u = 0; u < NU; u++) {
      const i = id(u, NV - 1) * 3, a = (u / NU) * Math.PI * 2, r = 1.12 + 0.09 * Math.sin(a * 3) + 0.05 * Math.sin(a * 7 + 1)
      at[i] = Math.cos(a) * r; at[i + 1] = 3.02 + 0.1 * Math.sin(a * 2 + 1); at[i + 2] = Math.sin(a) * r
    }
    for (let i = 0; i < at.length; i += 3) {
      for (const [bx, by, bz, r] of balls) {
        const x = at[i] - bx, y = at[i + 1] - by, z = at[i + 2] - bz, d2 = x * x + y * y + z * z
        if (d2 >= r * r || !d2) continue
        const k = r / Math.sqrt(d2)
        at[i] = bx + x * k; at[i + 1] = by + y * k; at[i + 2] = bz + z * k
        for (let n = 0; n < 3; n++) old[i + n] += (at[i + n] - old[i + n]) * 0.6
      }
      if (at[i + 1] < 0.015) { at[i + 1] = 0.015; old[i] += (at[i] - old[i]) * 0.7; old[i + 2] += (at[i + 2] - old[i + 2]) * 0.7 }
    }
  }
  return at
}

const at = drape(), packed = Int16Array.from(at, (v) => Math.round(v * 8000))
writeFileSync('src/studio/sack.ts', `// Written by tools/drape-sack.ts. Points of the cloth, 132 round and 50 up, in 1/8000 of a unit.\nexport const SACK = '${Buffer.from(packed.buffer).toString('base64')}'\n`)
