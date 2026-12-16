// Everything sent to recyclers, pressed into one block on a pallet. Each band is one material, and its
// thickness is its share of the weight: twice as many kilograms, twice as thick.
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { clear, concrete, film, lathe, metal, random, surface } from './matter'
import type { Look, Piece } from './stage'

export const balesLook = (): Look => ({
  backdrop: concrete('#cbced1'),
  key: { color: '#fff6ea', power: 3.1, from: [-15, 17, 11], size: 9 },
  dome: { color: '#eef3fa', power: 1.2 },
  room: '#6f7275',
  panels: [
    [-13, 11, 8, 10, 13, 7, '#fffaf2'],
    [13, 7, 5, 2, 16, 6, '#f2f7ff'],
    [1, 17, 1, 13, 6, 4, '#ffffff'],
    [6, 4, 17, 7, 12, 0.1, '#26282a'],
    [-4, 9, 17, 10, 1.6, 4, '#ffffff'],
    [0, -9, 0, 40, 40, 0.7, '#b9b9b5'],
  ],
  env: 0.55, exposure: 1.02, turn: -0.62, height: 0.2,
})

const W = 4.7, D = 3.9, TALL = 4.9, DECK = 0.56
const pick = <V,>(list: V[], r: number) => list[Math.floor(r * list.length)]

const smooth = (() => {
  const rnd = random(77), grid = Array.from({ length: 4096 }, rnd)
  const at = (x: number, y: number) => grid[((x & 63) + (y & 63) * 64)]
  return (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g)
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v - 0.5
  }
})()
/** Pressed material swells out between the straps. */
const swell = (along: number, gap: number) => 0.075 * Math.abs(Math.cos((along / gap) * Math.PI)) ** 0.7 - 0.03

/** Sheets stacked flat, each a little out of line with the next. */
function sheets(h: number, thick: number, seed: number, tint: (r: () => number) => T.Color, ragged: number) {
  const rnd = random(seed), count = Math.max(1, Math.round(h / (thick * 1.12))), pitch = h / count, parts: T.BufferGeometry[] = []
  for (let i = 0; i < count; i++) {
    const g = new T.BoxGeometry(W, Math.min(thick, pitch * 0.96), D, 32, 1, 26), p = g.attributes.position
    // Nobody sees the middle of a sheet.
    const seen: number[] = [], idx = g.index!
    for (let k = 0; k < idx.count; k += 3) if ([0, 1, 2].some((n) => { const v = idx.getX(k + n); return Math.abs(p.getX(v)) > W * 0.38 || Math.abs(p.getZ(v)) > D * 0.37 })) seen.push(idx.getX(k), idx.getX(k + 1), idx.getX(k + 2))
    g.setIndex(seen); g.clearGroups()
    const color = tint(rnd), colors = new Float32Array(p.count * 3)
    const dx = (rnd() - 0.5) * ragged, dz = (rnd() - 0.5) * ragged, spin = (rnd() - 0.5) * 0.02, inset = [0, 1, 2, 3].map(() => rnd() < 0.18 ? rnd() * ragged * 2.4 : rnd() * ragged * 0.35)
    const y0 = (i + 0.5) * pitch, edge = Math.sin((y0 / h) * Math.PI)
    for (let k = 0; k < p.count; k++) {
      let x = p.getX(k), z = p.getZ(k)
      const ex = Math.abs(x) / (W / 2), ez = Math.abs(z) / (D / 2)
      const out = smooth(x * 2.3 + i * 5.1, z * 2.3 + i * 3.7) * ragged * 0.7
      x += Math.sign(x) * ex ** 6 * (swell(z, 1.5) + out - inset[x > 0 ? 0 : 1]); z += Math.sign(z) * ez ** 6 * (swell(x, 1.5) + out - inset[z > 0 ? 2 : 3])
      const rim = Math.max(ex, ez) ** 10
      const y = y0 + p.getY(k) + edge * (smooth(x * 0.8 + 9, z * 0.8 + y0 * 0.7) * 0.1 + rim * smooth(x * 1.9 + i * 2.2, z * 1.9 - i * 1.3) * pitch * 1.3)
      p.setXYZ(k, x * Math.cos(spin) - z * Math.sin(spin) + dx * 0.5, y, x * Math.sin(spin) + z * Math.cos(spin) + dz * 0.5)
      color.toArray(colors, k * 3)
    }
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(g)
  }
  const all = mergeGeometries(parts)
  all.computeVertexNormals()
  return all
}

const board = () => surface(new T.MeshPhysicalMaterial({ roughness: 0.92, vertexColors: true }), /* glsl */ `
  float kind = fract(vColor.r * 91.7 + vColor.b * 37.);
  if (abs(face.y) < .6) {
    float run = abs(face.z) > abs(face.x) ? at.x : at.z, v = vUv.y, wave = .5 + .33 * sin(run * 78. + kind * 40. + noise(at * 3.) * 3.);
    bool open = (abs(face.z) > abs(face.x)) == (kind > .42);
    float ply = smoothstep(.1, .16, v) * smoothstep(.9, .84, v);
    float flute = open ? smoothstep(.2, .09, abs(v - wave)) : .55 + .3 * noise(vec3(run * 20., v * 3., kind * 9.));
    float hole = ply * (1. - flute);
    diffuseColor.rgb *= mix(1.06, .2, hole);
    height -= .012 * hole;
  }
  diffuseColor.rgb *= .84 + .3 * fbm(at * vec3(1.6, 5., 1.6));
  diffuseColor.rgb *= 1. - .35 * smoothstep(.62, .75, fbm(at * 2.4 + 8.)) * .7;
  height += .003 * noise(at * vec3(40., 60., 40.));`)

const pages = () => surface(new T.MeshPhysicalMaterial({ roughness: 0.85, vertexColors: true }), /* glsl */ `
  float leaf = noise(vec3(at.x * 2.2, at.y * 190., at.z * 2.2)), curl = noise(vec3(at.x * 7., at.y * 60., at.z * 7.));
  float side = step(abs(face.y), .6);
  diffuseColor.rgb *= mix(1., .58 + .5 * leaf, side) * (.86 + .22 * curl);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.82, .68, .46), smoothstep(.45, .75, fbm(at * 1.3 + 2.)) * .6);
  height += side * (.006 * leaf + .01 * curl);`)

const rust = () => surface(new T.MeshPhysicalMaterial({ roughness: 0.85, metalness: 0.35 }), /* glsl */ `
  float a = fbm(at * 5. + vSeed * 40.), b = noise(at * 34.);
  diffuseColor.rgb = mix(vec3(.11, .05, .03), vec3(.4, .14, .035), smoothstep(.3, .62, a)); diffuseColor.rgb *= .7 + .5 * b;
  height += .006 * b + .006 * step(.5, fract(at.y * 9.)) * step(.3, vSeed);`)

const timber = () => surface(new T.MeshPhysicalMaterial({ color: '#b48a5a', roughness: 0.86 }), /* glsl */ `
  vec3 q = at * vec3(.9, 11., 11.) + vSeed * 30.; float ring = fbm(q), line = noise(at * vec3(2.5, 70., 70.));
  diffuseColor.rgb = mix(vec3(.42, .27, .14), vec3(.68, .5, .3), ring) * (.78 + .3 * line);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.3, .29, .27), smoothstep(.45, .7, fbm(at * 1.3)) * .55);
  height += .006 * line + .006 * ring;`)

const lid = () => surface(new T.MeshPhysicalMaterial({ metalness: 1, roughness: 0.26 }), /* glsl */ `
  float crease = abs(noise(at * 13. + vSeed * 20.) - .5);
  float bare = max(smoothstep(.4, .0, length(at.xz) - .0) * .0, step(.62, noise(at * 5. + vSeed * 50.)));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.82), bare * .85);
  roughnessFactor += .25 * noise(at * 9.);
  height += .018 * crease;`)

/** A drink bottle after the press: flat, folded, never twice the same. */
function crushed(seed: number) {
  const p = (x: number, y: number): [number, number] => [x * 0.27, (y - 0.5) * 1.35]
  const twist = random(seed), a0 = twist() * 6, b0 = twist() * 6, waist = twist() * 0.3 + 0.1
  const squash = (g: T.BufferGeometry) => {
    const q = g.attributes.position
    for (let i = 0; i < q.count; i++) {
      const x = q.getX(i), y = q.getY(i), z = q.getZ(i), neck = T.MathUtils.smoothstep(y, 0.34, 0.6)
      const fold = 1 - neck, k = y * 7 + a0
      q.setXYZ(i,
        x * (1 + fold * (0.24 - waist * Math.cos(y * 4 + b0))) + fold * 0.05 * Math.sin(k * 1.7),
        y + fold * 0.035 * Math.sin(x * 14 + b0),
        z * (1 - fold * 0.7) + fold * (0.07 * Math.sin(k) + 0.05 * Math.sin(x * 17 + k * 2.1) + 0.14 * smooth(x * 9 + seed * 7, y * 5 + seed)))
    }
    g.computeVertexNormals()
    return g
  }
  const body = squash(lathe([p(0, 0.03), p(0.6, 0), p(0.95, 0.03), p(1, 0.1), ...Array.from({ length: 12 }, (_, i): [number, number] => p(0.97 + 0.03 * Math.cos(i * 3), 0.13 + i * 0.048)), p(0.98, 0.72), p(0.7, 0.83), p(0.4, 0.89), p(0.35, 0.94)], 26))
  const cap = squash(lathe([p(0, 1), p(0.4, 1), p(0.43, 0.985), p(0.43, 0.935), p(0, 0.93)], 28))
  const label = squash(lathe([p(1.02, 0.36), p(1.02, 0.4), p(1.02, 0.5), p(1.02, 0.6)], 36))
  return { body, cap, label }
}

interface Layer { id: string; color: string; now: number; before: number }

const put = (geometry: T.BufferGeometry, material: T.Material, into: T.Object3D) => {
  const mesh = new T.Mesh(geometry, material)
  mesh.castShadow = mesh.receiveShadow = true
  into.add(mesh)
  return mesh
}
const many = (geometry: T.BufferGeometry, material: T.Material, at: T.Matrix4[], into: T.Object3D, colors?: T.Color[]) => {
  const mesh = new T.InstancedMesh(geometry, material, at.length)
  at.forEach((m, i) => { mesh.setMatrixAt(i, m); if (colors) mesh.setColorAt(i, colors[i]) })
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false
  into.add(mesh)
  return mesh
}
const pose = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s = 1) =>
  new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new T.Vector3(s, s, s))

function core(h: number, color: string, glow: number, inset: number, into: T.Object3D) {
  put(new T.BoxGeometry(W - inset, h * 0.9, D - inset).translate(0, h / 2, 0), new T.MeshStandardMaterial({ color, roughness: 1, emissive: color, emissiveIntensity: glow }), into)
}

const build: Record<string, (h: number, into: T.Group) => void> = {
  cardboard(h, into) {
    const tones = ['#b3936c', '#a5845d', '#bd9f78', '#98795a', '#ad8c65', '#c2a680', '#d6cdbd']
    put(sheets(h, 0.058, 3, (r) => new T.Color(pick(tones, r())).offsetHSL((r() - 0.5) * 0.012, 0, (r() - 0.5) * 0.05), 0.11), board(), into)
  },
  paper(h, into) {
    const tones = ['#e9e6de', '#dcd8cd', '#cfccc4', '#efede8', '#d9d2c0', '#e4e0d6', '#e9e6de', '#dcd8cd', '#8fa3b5', '#c98f83', '#d8c27c']
    put(sheets(h, 0.03, 8, (r) => new T.Color(pick(tones, r())).offsetHSL(0, 0, (r() - 0.5) * 0.05), 0.1), pages(), into)
  },
  glass(h, into) {
    const rows = Math.max(1, Math.round((h / 0.172 - 2) / 1.732) + 1), r = h / (2 + 1.732 * (rows - 1)), rnd = random(21)
    const across = Math.floor((W - 0.06) / (2 * r)), long = D / 2 - 0.06, at: T.Matrix4[] = [], colors: T.Color[] = []
    for (let row = 0; row < rows; row++) for (let i = 0; i < across - (row % 2); i++) for (const end of [-1, 1]) {
      const x = (i - (across - 1 - (row % 2)) / 2) * 2 * r, flip = rnd() < 0.3 ? -1 : 1
      at.push(pose(x + (rnd() - 0.5) * 0.02, r + row * r * 1.732, end * long * 0.5 + (rnd() - 0.5) * 0.08, (Math.PI / 2) * -end * flip, 0, 0))
      colors.push(new T.Color(pick(['#4fae62', '#3c9a52', '#c9782c', '#b5651c', '#5fb873', '#e2f0ea', '#c9782c', '#4fae62'], rnd())))
    }
    const q = (x: number, y: number): [number, number] => [x * r * 0.985, (y - 0.5) * long * 0.98]
    const bottle = lathe([q(0, 0.05), q(0.45, 0.035), q(0.72, 0.004), q(0.86, 0), q(0.97, 0.02), q(1, 0.05), q(1, 0.52), q(0.96, 0.6), q(0.76, 0.69), q(0.5, 0.76), q(0.41, 0.82), q(0.38, 0.93), q(0.45, 0.935), q(0.45, 0.97), q(0.4, 1), q(0.28, 1)], 24)
    const glass = clear('#ffffff', 0.1, 0.04); glass.attenuationDistance = Infinity
    many(bottle, surface(glass, 'height += .004 * fbm(at * 5.) ; roughnessFactor += .12 * smoothstep(.5, .75, fbm(at * 3. + vSeed * 30.)); diffuseColor.rgb *= .8 + .3 * fbm(at * 4. + vSeed * 9.);'), at, into, colors)
    core(h, '#5d6a4c', 0.16, 0.75, into)
  },
  cans(h, into) {
    const rnd = random(4), at: T.Matrix4[] = [], colors: T.Color[] = [], r = 0.3
    const g = lathe([[0, 0], [r * 0.78, 0], [r * 0.86, h * 0.1], [r, h * 0.28], [r * 0.9, h * 0.48], [r * 1.04, h * 0.7], [r * 0.86, h * 0.94], [r * 0.78, h], [r * 0.72, h * 0.9], [0.01, h * 0.9]], 36)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) { const k = 1 + smooth(p.getX(i) * 9 + 4, p.getZ(i) * 9 + p.getY(i) * 20) * 0.28; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k) }
    g.computeVertexNormals()
    const nx = 9, nz = 7
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      at.push(pose((i / (nx - 1) - 0.5) * (W - 0.46) + (rnd() - 0.5) * 0.05, (rnd() - 0.5) * h * 0.2, (k / (nz - 1) - 0.5) * (D - 0.46) + (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.1, rnd() * 6, (rnd() - 0.5) * 0.1))
      colors.push(new T.Color(pick(['#d9dadb', '#b5121b', '#1b4c9c', '#d9dadb', '#1f7a3a', '#c9a24a', '#c7c8ca'], rnd())))
    }
    many(g, lid(), at, into, colors)
    core(h, '#55575a', 0, 0.5, into)
  },
  iron(h, into) {
    const rnd = random(13), at: T.Matrix4[] = []
    for (let x = -W / 2 + 0.08; x < W / 2 - 0.04;) {
      const s = 0.7 + rnd() * 0.3
      at.push(pose(x, (h / 2) * s, (rnd() - 0.5) * 0.16, Math.PI / 2, 0, 0, s))
      x += h * s * (1.0 + rnd() * 0.12)
    }
    many(new T.CylinderGeometry(h / 2, h / 2, D + 0.1, 14, 1), rust(), at, into)
    core(h, '#2a1a12', 0, 0.6, into)
  },
  pet(h, into) {
    const rnd = random(31), kinds = [1, 2, 3, 4].map(crushed), tints = ['#ffffff', '#f2fafc', '#cdeaf2', '#ffffff', '#bfe3d2'], lids = ['#1f62b4', '#f4f4f2', '#1f62b4', '#c21d1d', '#2c8a43', '#f08a1c', '#f4f4f2']
    const at: T.Matrix4[][] = [[], [], [], []]
    const add = (x: number, y: number, z: number, rx: number, ry: number, rz: number) => at[Math.floor(rnd() * 4)].push(pose(x, y, z, rx, ry, rz, 0.88 + rnd() * 0.26))
    const rows = Math.max(1, Math.round(h / 0.17))
    for (let row = 0; row < rows; row++) {
      const y = 0.17 + (h - 0.3) * (rows > 1 ? row / (rows - 1) : 0.5)
      for (const side of [-1, 1]) {
        // Along each face the bottles lie flat, some with a neck or a base pointing out.
        for (let x = -W / 2 + 0.3; x < W / 2 - 0.2; x += 0.52 + rnd() * 0.2) rnd() < 0.24
          ? add(x, y, side * (D / 2 - 0.5 + rnd() * 0.12), Math.PI / 2 * side, (rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.4)
          : add(x, y, side * (D / 2 - 0.16 + rnd() * 0.06), (rnd() - 0.5) * 0.5 + (side > 0 ? 0 : Math.PI), 0, Math.PI / 2 + (rnd() - 0.5) * 0.5)
        for (let z = -D / 2 + 0.3; z < D / 2 - 0.2; z += 0.52 + rnd() * 0.2) rnd() < 0.24
          ? add(side * (W / 2 - 0.5 + rnd() * 0.12), y, z, Math.PI / 2, Math.PI / 2 * side + (rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.4)
          : add(side * (W / 2 - 0.16 + rnd() * 0.06), y, z, (rnd() - 0.5) * 0.4, Math.PI / 2 * side, Math.PI / 2 + (rnd() - 0.5) * 0.5)
      }
    }
    for (let x = -W / 2 + 0.5; x < W / 2 - 0.3; x += 0.48) for (let z = -D / 2 + 0.5; z < D / 2 - 0.3; z += 0.62)
      add(x + (rnd() - 0.5) * 0.2, h - 0.1 + rnd() * 0.06, z + (rnd() - 0.5) * 0.2, Math.PI / 2 + (rnd() - 0.5) * 0.3, rnd() * 6.3, (rnd() - 0.5) * 0.3)
    const plastic = film('#ffffff', 0.1, 0.62, 'height += .02 * abs(noise(at * 9. + vSeed * 30.) - .5) + .012 * abs(noise(at * 23.) - .5); roughnessFactor += .1 * smoothstep(.45, .7, fbm(at * 5. + vSeed * 12.));')
    const top = surface(new T.MeshPhysicalMaterial({ roughness: 0.42 }), 'height += .002 * noise(at * 20.);')
    const wrap = surface(new T.MeshPhysicalMaterial({ roughness: 0.36, side: T.DoubleSide }), 'height += .012 * abs(noise(at * 12. + vSeed * 9.) - .5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.9), step(.55, noise(at * vec3(4., 9., 4.) + vSeed * 50.)) * .8);')
    kinds.forEach(({ body, cap, label }, i) => {
      const spots = at[i]
      if (!spots.length) return
      many(body, plastic, spots, into, spots.map(() => new T.Color(pick(tints, rnd()))))
      const shut = spots.filter(() => rnd() < 0.6)
      if (shut.length) many(cap, top, shut, into, shut.map(() => new T.Color(pick(lids, rnd()))))
      const some = spots.filter(() => rnd() < 0.34)
      if (some.length) many(label, wrap, some, into, some.map(() => new T.Color(pick(['#1d63b8', '#c8262b', '#2b8f4a', '#e9e9e6'], rnd()))))
    })
    core(h, '#8fa3ab', 0.03, 0.8, into)
  },
}
/** A material the bank added itself: plain pressed sheets in its own colour. */
const other = (color: string) => (h: number, into: T.Group) => {
  put(sheets(h, 0.05, 40, (r) => new T.Color(color).offsetHSL(0, 0, (r() - 0.5) * 0.08), 0.1), pages(), into)
}

function strap(span: number, tall: number, width: number) {
  const r = 0.1, x = span / 2, path: [number, number][] = []
  const corner = (cx: number, cy: number, from: number) => { for (let i = 0; i <= 8; i++) { const a = from - (i / 8) * (Math.PI / 2); path.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]) } }
  corner(-x + r, r - 0.05, -Math.PI / 2); for (let i = 1; i < 12; i++) path.push([-x, 0.1 + (tall - 0.2) * (i / 12)])
  corner(-x + r, tall - r + 0.02, Math.PI); for (let i = 1; i < 12; i++) path.push([-x + r + (span - 2 * r) * (i / 12), tall + 0.02 - 0.02 * Math.sin((i / 12) * Math.PI)])
  corner(x - r, tall - r + 0.02, Math.PI / 2); for (let i = 1; i < 12; i++) path.push([x, tall - 0.1 - (tall - 0.2) * (i / 12)])
  corner(x - r, r - 0.05, 0); path.push(path[0])
  const position: number[] = [], index: number[] = []
  path.forEach(([px, py], i) => {
    position.push(px, py, -width / 2, px, py, width / 2)
    if (i) { const a = i * 2 - 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
  })
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3)); g.setIndex(index); g.computeVertexNormals()
  return g
}

const ORDER = ['iron', 'glass', 'cardboard', 'paper', 'cans', 'pet']

export function buildBales({ layers, drop, first, onCount }: { layers: Layer[]; drop: boolean; first: boolean; onCount: (grams: number) => void }): Piece {
  const object = new T.Group(), total = layers.reduce((s, l) => s + l.now, 0), was = layers.reduce((s, l) => s + l.before, 0)
  const rank = (l: Layer) => (ORDER.indexOf(l.id) + 1 || 5.5)
  const bands = layers.map((layer, i) => ({ ...layer, i, h: (layer.now / total) * TALL, group: new T.Group() })).sort((a, b) => rank(a) - rank(b))
  for (const band of bands) { (build[band.id] ?? other(band.color))(band.h, band.group); object.add(band.group) }

  const wood = timber(), plank = (w: number, h: number, d: number, x: number, y: number, z: number) => put(new T.BoxGeometry(w, h, d, 1, 1, 1), wood, object).position.set(x, y, z)
  for (let i = 0; i < 6; i++) plank(W + 0.24, 0.09, 0.5, (i % 2 ? 1 : -1) * 0.015, DECK - 0.045, (i / 5 - 0.5) * (D - 0.36))
  for (const z of [-1, 0, 1]) { plank(W + 0.2, 0.09, 0.42, 0, 0.045, z * (D / 2 - 0.25)); for (const x of [-1, 0, 1]) plank(0.5, 0.38, 0.42, x * (W / 2 - 0.2), 0.28, z * (D / 2 - 0.25)) }

  const steel = surface(metal('#8d939a', 0.34), 'roughnessFactor += .25 * fbm(at * 6.); diffuseColor.rgb *= .75 + .4 * fbm(at * 3.);'), straps = new T.Group()
  steel.side = T.DoubleSide
  for (const x of [-1.5, 0, 1.5]) { const s = put(strap(D + 0.1, TALL, 0.13), steel, straps); s.rotation.y = Math.PI / 2; s.position.x = x }
  for (const z of [-0.75, 0.75]) { const s = put(strap(W + 0.1, TALL + 0.02, 0.13), steel, straps); s.position.z = z }
  straps.position.y = DECK; object.add(straps)

  const START = 0.35, GAP = 0.2, FALL = 0.42, PRESS = first ? START + GAP * (bands.length - 1) + FALL + 0.35 : 1.35
  const anchors = layers.map(() => new T.Vector3())
  let told = -1
  return {
    object, anchors, tall: 8.1, middle: 2.66,
    step(clock) {
      const t = drop ? clock : 1e6
      const p = t - PRESS, push = p <= 0 ? 0 : 1 - Math.exp(-7 * p) * Math.cos(p * 16)
      const open = first ? 1 : T.MathUtils.smoothstep(t, 0.1, 0.7)
      let y = DECK
      bands.forEach((band, n) => {
        const share = first ? 1 : band.before / band.now, loose = 1.2
        const grown = first ? loose : share + (loose - share) * open
        const k = Math.max(0.02, grown + (1 - grown) * push)
        const land = first ? START + n * GAP : 0.7 + n * 0.04
        const high = first ? (t < land ? 1 : Math.max(0, 1 - ((t - land) / FALL) ** 2)) * 7.5 : open * (n + 0.3) * 0.13 * (1 - T.MathUtils.clamp((t - land) / 0.3, 0, 1) ** 2)
        const since = t - land - (first ? FALL : 0.3), jolt = since > 0 ? Math.exp(-9 * since) * Math.sin(since * 26) * 0.1 : 0
        const h = k * (1 - jolt)
        band.group.position.y = y + high
        band.group.scale.y = h
        if (high > 7.4) band.group.visible = false; else band.group.visible = true
        anchors[band.i].set(W / 2 + 0.1, y + (band.h * k) / 2, D / 2 + 0.1)
        y += band.h * h
      })
      straps.visible = p > 0.04 || (!first && t < 0.1)
      straps.scale.y = (y - DECK) / TALL
      const grams = Math.round((was + (total - was) * T.MathUtils.clamp(first ? (t - START - FALL) / (PRESS - START) : p * 2.2 + 0.1, 0, 1)) / 1000) * 1000
      const shown = p > 0.6 ? total : grams
      if (shown !== told) onCount((told = shown))
      return p < 1.3
    },
  }
}
