// The dial scale: enamelled steel, a glass face, and a sack on the pan, filled with what is being weighed.
// On the overview the black hand shows kilograms sent to recyclers and the red hand everything collected.
import * as T from 'three'
import { board, canvasMap, enamel, film, lathe, lid, metal, pages, pane, paperSheet, rubber, rust, surface, woven } from './matter'
import { random } from './random'
import { SACK } from './sack'
import type { Look, Piece } from './stage'

/** Where the camera stands. */
export type View = 'front' | 'opening'

export const MARIGOLD = '#e8960c'

export const scaleLook = (view: View): Look => ({
  backdrop: paperSheet(MARIGOLD),
  key: { color: '#fff0d8', power: 3.5, from: [-14, 17, 13], size: 9 },
  dome: { color: '#ffe2b4', power: 0.95 },
  room: '#75695a',
  panels: [
    [-13, 10, 8, 9, 14, 8, '#fff6ea'],
    [13, 6, 5, 1.6, 16, 9, '#fff3e0'],
    [1, 17, 2, 12, 4, 4, '#fffaf2'],
    [7, 3, 17, 5, 14, 0.02, '#2a1806'],
    [-3, 9, 17, 12, 1.6, 5, '#fff6ea'],
    [-6, 1, 17, 3, 8, 1.2, '#ffe9c8'],
    [-4, 7, -15, 14, 9, 1.3, '#ffd9a0'],
    [0, -9, 0, 40, 40, 0.8, '#c99a55'],
  ],
  env: 0.5, exposure: 1, ...(view === 'opening' ? { turn: 0.52, height: 0.24 } : { turn: -0.4, height: 0.16 }),
})

const DIAL = 1.36, DIAL_Y = 2.28, FRONT = 1.02

function face(max: number) {
  return canvasMap(1536, 1536, (pen) => {
    pen.translate(768, 768)
    pen.fillStyle = '#f7f1e1'; pen.fillRect(-768, -768, 1536, 1536)
    // Sunlight has yellowed the rim of the card.
    const age = pen.createRadialGradient(0, 0, 420, 0, 0, 768)
    age.addColorStop(0, 'rgba(190,140,60,0)'); age.addColorStop(1, 'rgba(170,112,36,.32)')
    pen.fillStyle = age; pen.fillRect(-768, -768, 1536, 1536)
    pen.fillStyle = pen.strokeStyle = '#1d1712'
    pen.lineWidth = 5
    pen.beginPath(); pen.arc(0, 0, 690, 0, 7); pen.stroke()
    for (let i = 0; i < 200; i++) {
      pen.save(); pen.rotate((i / 200) * Math.PI * 2)
      const big = i % 20 === 0, mid = i % 10 === 0
      pen.fillRect(big ? -6 : mid ? -4 : -1.8, -690, big ? 12 : mid ? 8 : 3.6, big ? 92 : mid ? 70 : 42)
      pen.restore()
    }
    pen.textAlign = 'center'; pen.textBaseline = 'middle'
    pen.font = `700 ${max >= 1e6 ? 92 : 108}px "Instrument Sans Variable"`
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, text = String(+((max / 1000) * (i / 10)).toFixed(2))
      pen.fillText(text, Math.sin(a) * 482, -Math.cos(a) * 512 + 6)
    }
    pen.font = '600 92px "Instrument Sans Variable"'; pen.fillText('kg', 0, 246)
  })
}

function bottle(height: number, r: number) {
  const p = (x: number, y: number): [number, number] => [x * r, y * height]
  const ribs: [number, number][] = Array.from({ length: 25 }, (_, i) => p(0.97 + 0.03 * Math.cos((i / 24) * Math.PI * 12), 0.1 + i * 0.011))
  const body = lathe([p(0, 0.035), p(0.35, 0.03), p(0.62, 0), p(0.85, 0.008), p(0.97, 0.04), p(1, 0.08), ...ribs, p(0.94, 0.4), p(0.94, 0.62), p(1, 0.645), p(0.99, 0.69), p(0.9, 0.76), p(0.68, 0.84), p(0.44, 0.895), p(0.35, 0.91), p(0.35, 0.93), p(0.42, 0.932), p(0.42, 0.94), p(0.34, 0.945), p(0.34, 0.965)], 48)
  const cap = lathe([p(0, 1), p(0.36, 1), p(0.4, 0.992), p(0.405, 0.955), p(0.405, 0.947), p(0, 0.947)], 60)
  const label = lathe([p(0.955, 0.41), p(0.958, 0.42), p(0.958, 0.6), p(0.955, 0.61)], 48)
  // A few dents: nobody brings in a perfect bottle.
  return { body, cap, label }
}

/** The cloth, draped beforehand by tools/drape-sack.ts. */
function sack() {
  const NU = 132, NV = 50, raw = new Int16Array(Uint8Array.from(atob(SACK), (c) => c.charCodeAt(0)).buffer)
  const at = Float32Array.from(raw, (v) => v / 8000), id = (u: number, v: number) => v * NU + (u % NU)
  const geometry = new T.BufferGeometry(), position: number[] = [], uv: number[] = [], index: number[] = []
  for (let v = 0; v < NV; v++) for (let u = 0; u <= NU; u++) {
    const i = id(u, v) * 3
    position.push(at[i], at[i + 1], at[i + 2]); uv.push(u / NU, v / (NV - 1))
    if (v + 1 < NV && u < NU) { const a = v * (NU + 1) + u, b = a + NU + 1; index.push(a, b, a + 1, b, b + 1, a + 1) }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  // The two sides of the seam are one thread.
  const n = geometry.attributes.normal
  for (let v = 0; v < NV; v++) {
    const a = v * (NU + 1), b = a + NU, m = new T.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize()
    n.setXYZ(a, m.x, m.y, m.z); n.setXYZ(b, m.x, m.y, m.z)
  }
  return geometry
}

export interface Motion {
  /** What happens to the sack: it is already there, it drops in, it makes way for a new one, or the pan is empty.
   *  When live, it follows the weight being typed: a sack for any weight, none for zero. */
  sack: 'rest' | 'drop' | 'swap' | 'empty' | 'live'
  /** Grams under each hand, before and after. */
  black: [number, number]
  red?: [number, number]
  max: number
  material?: string
  onCount?: (grams: number) => void
}
export interface Scale extends Piece { show: (motion: Motion) => void }

export function buildScale(): Scale {
  const object = new T.Group(), top = new T.Group(), load = new T.Group()
  const put = (geometry: T.BufferGeometry, material: T.Material, into: T.Object3D = object, casts = true) => {
    const mesh = new T.Mesh(geometry, material)
    mesh.castShadow = casts; mesh.receiveShadow = true
    into.add(mesh)
    return mesh
  }

  // Housing: one pressed shell, wide at the foot and round at the shoulders.
  const s = new T.Shape()
  s.moveTo(-1.62, 0.2); s.lineTo(1.62, 0.2); s.quadraticCurveTo(1.82, 0.2, 1.8, 0.42)
  s.bezierCurveTo(1.74, 1.1, 1.56, 1.5, 1.55, 2.3); s.lineTo(1.55, 3.0); s.quadraticCurveTo(1.55, 3.78, 0.78, 3.78)
  s.lineTo(-0.78, 3.78); s.quadraticCurveTo(-1.55, 3.78, -1.55, 3.0); s.lineTo(-1.55, 2.3)
  s.bezierCurveTo(-1.56, 1.5, -1.74, 1.1, -1.8, 0.42); s.quadraticCurveTo(-1.82, 0.2, -1.62, 0.2)
  const shell = new T.ExtrudeGeometry(s, { depth: 1.6, bevelSize: 0.16, bevelThickness: 0.2, bevelSegments: 10, curveSegments: 40 }).translate(0, 0, -0.8)
  const paint = enamel('#efe9da')
  put(shell, paint)
  // A seam and two screws, where the front plate meets the case.
  const steel = metal('#c9c6bf', 0.26), polished = metal('#e4e1da', 0.12)
  for (const x of [-1.42, 1.42]) for (const y of [0.52]) {
    const screw = put(lathe([[0, 0.05], [0.07, 0.048], [0.1, 0.02], [0.105, 0]], 24).rotateX(Math.PI / 2), steel)
    screw.position.set(x, y, 1.0)
    const slot = put(new T.BoxGeometry(0.15, 0.02, 0.02), rubber()); slot.position.set(x, y, 1.046); slot.rotation.z = x
  }
  for (const x of [-1.35, 1.35]) for (const z of [-0.65, 0.65]) put(new T.CylinderGeometry(0.19, 0.22, 0.2, 32), rubber()).position.set(x, 0.1, z)

  // Dial: bezel, card, hands, glass.
  const dial = new T.Group()
  dial.position.set(0, DIAL_Y, FRONT); object.add(dial)
  put(lathe([[DIAL - 0.07, 0.02], [DIAL - 0.07, 0.12], ...Array.from({ length: 17 }, (_, i): [number, number] => [DIAL + 0.04 - 0.11 * Math.cos((i / 16) * Math.PI), 0.12 + 0.13 * Math.sin((i / 16) * Math.PI)]), [DIAL + 0.15, -0.06]], 128).rotateX(Math.PI / 2), polished, dial)
  const card = new T.CircleGeometry(DIAL - 0.04, 96)
  const cardMat = surface(new T.MeshPhysicalMaterial({ map: face(1_000_000), roughness: 0.62 }), 'diffuseColor.rgb *= .95 + .1 * fbm(at * 3.); height += .001 * noise(at * 30.);')
  put(card, cardMat, dial).position.z = 0.015
  const hand = (shape: T.Shape, z: number, material: T.Material) => {
    const mesh = put(new T.ExtrudeGeometry(shape, { depth: 0.012, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }), material, dial)
    mesh.position.z = z
    return mesh
  }
  const long = new T.Shape(); long.moveTo(-0.045, -0.3); long.lineTo(-0.034, 0.7); long.lineTo(0, 1.17); long.lineTo(0.034, 0.7); long.lineTo(0.045, -0.3); long.absarc(0, -0.36, 0.1, 0.9, Math.PI - 0.9, true)
  const thin = new T.Shape(); thin.moveTo(-0.014, -0.34); thin.lineTo(-0.01, 1.2); thin.lineTo(0.01, 1.2); thin.lineTo(0.014, -0.34)
  const red = hand(thin, 0.06, new T.MeshPhysicalMaterial({ color: '#b3160c', roughness: 0.35, clearcoat: 0.5 }))
  const dark = hand(long, 0.095, new T.MeshPhysicalMaterial({ color: '#15110d', roughness: 0.3, clearcoat: 0.6 }))
  put(lathe([[0, 0.165], [0.06, 0.16], [0.1, 0.135], [0.11, 0.1], [0.11, 0.02]], 48).rotateX(Math.PI / 2), polished, dial)
  const dome = lathe(Array.from({ length: 25 }, (_, i): [number, number] => { const r = (i / 24) * (DIAL - 0.03); return [r, 0.2 + 0.11 * (1 - (r / DIAL) ** 2)] }), 96).rotateX(Math.PI / 2)
  put(dome, pane(), dial, false)

  // Column and pan. They sink a little under the load.
  object.add(top)
  put(lathe([[0, 3.98], [0.62, 3.98], [0.66, 3.96], [0.66, 3.9]], 64), polished, object)
  put(lathe([[0, 4.36], [0.3, 4.36], [0.3, 3.7]], 48), steel, top)
  for (let i = 0; i < 4; i++) { const arm = put(new T.BoxGeometry(1.8, 0.09, 0.16).translate(0.9, 0, 0), steel, top); arm.position.y = 4.36; arm.rotation.y = Math.PI / 4 + (i * Math.PI) / 2; arm.rotation.z = 0.02 }
  put(lathe([[0, 4.42], [1.75, 4.42], [2.0, 4.45], [2.16, 4.55], [2.24, 4.72], [2.27, 4.735], [2.3, 4.72], [2.3, 4.7], [2.22, 4.52], [2.04, 4.41], [1.78, 4.375], [0, 4.375]], 128), metal('#d8d6d0', 0.2, true), top)

  // The sack. Its cloth never changes, only what is in it.
  load.position.y = 4.43; top.add(load)
  put(sack(), woven(), load).rotation.y = 0.6
  fillings(put).forEach((group, name) => { group.name = name; load.add(group) })

  const START = 0.15, LIFT = 0.42, FALL = 0.62
  let max = 1_000_000, now: Motion = { sack: 'empty', black: [0, 0], max }, inside = '', told = -1
  const turn = (grams: number) => -(grams / max) * Math.PI * 2
  const ring = (t: number) => t <= 0 ? 0 : 1 - Math.exp(-1.75 * t) * Math.cos(t * 6.2)
  const dress = (material = 'pet') => {
    if (inside === material) return
    inside = material
    const known = load.children.some((group) => group.name === material)
    for (const group of load.children) if (group.name) group.visible = group.name === (known ? material : 'other')
  }
  const setDial = (next: number) => {
    if (next === max) return
    max = next
    cardMat.map?.dispose()
    cardMat.map = face(max)
  }
  const place = (high: number, since: number) => {
    const squash = since > 0 ? Math.exp(-5 * since) * Math.cos(since * 17) * 0.09 : 0
    load.visible = high < 1
    load.position.y = 4.43 + high * 6.5
    load.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5)
  }

  // Live weighing keeps its own state, because the next digit can come while the last one is still moving.
  const live = { clock: 0, high: 1, speed: 0, spin: 0, since: -1, sink: 0 }
  const follow = (clock: number) => {
    const wanted = now.black[1] > 0, material = now.material ?? 'pet', skip = clock > 1e5
    const aim = wanted ? turn(now.black[1]) : 0
    if (skip) {
      if (wanted) dress(material)
      Object.assign(live, { high: wanted ? 0 : 1, speed: 0, spin: 0, since: 9, sink: wanted ? 1 : 0 })
      dark.rotation.z = aim
    }
    let left = skip ? 0 : Math.min(0.1, Math.max(0, clock - live.clock))
    live.clock = clock
    for (; left > 0; left -= 1 / 240) {
      const dt = Math.min(left, 1 / 240)
      if (wanted && live.high >= 1) dress(material)
      if (wanted && inside === material) {
        if (live.high > 0) {
          live.speed = Math.min(0, live.speed) - 13 * dt
          live.high = Math.max(0, live.high + live.speed * dt)
          if (!live.high) { live.speed = 0; live.since = 0 }
        }
      } else if (live.high < 1) {
        live.speed = Math.max(0, live.speed) + 50 * dt
        live.high = Math.min(1, live.high + live.speed * dt)
        live.since = -1
        if (live.high >= 1) live.speed = 0
      }
      const on = wanted && !live.high
      if (on) live.since += dt
      live.spin += (70 * ((on ? aim : 0) - dark.rotation.z) - 5.6 * live.spin) * dt
      dark.rotation.z += live.spin * dt
      live.sink += ((on ? 1 : 0) - live.sink) * Math.min(1, 18 * dt)
    }
    place(live.high, live.since)
    top.position.y = -0.13 * live.sink
    const there = wanted ? live.high === 0 && live.since > 1.2 && inside === material : live.high === 1
    return !there || Math.abs(live.spin) > 0.002 || Math.abs(dark.rotation.z - aim) > 0.001
  }

  return {
    object, tall: 8.75, middle: 3.98,
    show(motion) {
      now = motion; told = -1; live.clock = 0
      red.visible = !!motion.red
      if (motion.sack !== 'swap') setDial(motion.max)
      if (motion.sack !== 'swap' && motion.sack !== 'live') dress(motion.material)
    },
    step(clock) {
      const { sack: move } = now
      if (move === 'live') return follow(clock)
      const lift = move === 'swap' ? LIFT : 0, wait = move === 'drop' ? START : 0
      const still = move === 'rest' || move === 'empty', t = still ? 1e6 : clock, since = t - lift - wait - FALL
      const up = Math.min(1, t / (lift || 1)), lifting = t < lift
      if (!lifting) { dress(now.material); setDial(now.max) }
      const after = ring(since)
      place(move === 'empty' ? 1 : lifting ? up * up : since >= 0 ? 0 : 1 - Math.max(0, (t - lift - wait) / FALL) ** 2, since)
      top.position.y = move === 'empty' ? 0 : lifting ? -0.13 * (1 - up) : -0.13 * after
      const reading = ([from, to]: [number, number]) => turn(from + (to - from) * (still ? 1 : after))
      dark.rotation.z = reading(now.black)
      if (now.red) red.rotation.z = reading(now.red)
      if (now.onCount) {
        const [from, to] = now.black, part = since > 2.2 ? 1 : since < 0 ? 0 : since < 0.3 ? Math.max(0, after) : 1 - Math.exp(-3.2 * since)
        const shown = part === 1 ? to : Math.round((from + (to - from) * Math.min(1, part)) / 1000) * 1000
        if (shown !== told) now.onCount((told = shown))
      }
      return since < 3.2
    },
  }
}

type Put = (geometry: T.BufferGeometry, material: T.Material, into: T.Object3D) => T.Mesh

/** What can stick out of the sack, by material. */
function fillings(put: Put) {
  const rnd = random(5), groups = new Map<string, T.Group>()
  const group = (name: string) => { const g = new T.Group(); g.visible = false; groups.set(name, g); return g }
  const tint = (geometry: T.BufferGeometry, color: string) => {
    const c = new T.Color(color), count = geometry.attributes.position.count
    geometry.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: count }, () => [c.r, c.g, c.b]).flat(), 3))
    return geometry
  }
  // Nothing leans towards the camera, where you would look into it from above.
  const spots: [number, number, number, number, number][] = [[0.08, 2.1, 0.02, -0.06, -0.12], [-0.52, 1.86, 0.2, 0.04, 0.3], [0.6, 1.84, 0.14, 0.04, -0.34], [-0.1, 1.95, -0.52, -0.3, 0.1], [0.3, 1.74, 0.5, 0.06, -0.14], [-0.22, 1.7, 0.56, 0.06, 0.12], [-0.6, 1.74, -0.38, -0.2, 0.4], [0.56, 1.76, -0.45, -0.3, -0.3]]

  const pet = group('pet'), { body, cap, label } = bottle(1.75, 0.31)
  const caps = ['#f4f2ec', '#b3160c', '#f4f2ec', '#b3160c', '#f4f2ec', '#b3160c', '#b3160c', '#f4f2ec']
  const plastic = film('#eef6f6', 0.16, 0.95, 'height += .02 * fbm(at * 3. + 2.) + .012 * abs(noise(at * 7.) - .5);')
  const ridged = 'float a = atan(at.z, at.x); height += .004 * sin(a * 60.) * step(.1, length(at.xz));'
  const lids = new Map([...new Set(caps)].map((color) => [color, surface(new T.MeshPhysicalMaterial({ color, roughness: 0.38 }), ridged)]))
  const printed = surface(new T.MeshPhysicalMaterial({ color: '#f3f1ea', roughness: 0.4 }), `
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.48, .02, .012), smoothstep(.79, .8, at.y) * smoothstep(1., .99, at.y));
    height += .006 * fbm(at * 6.);`)
  spots.forEach(([x, y, z, rx, rz], i) => {
    const one = new T.Group()
    one.position.set(x, y, z); one.rotation.set(rx, 0, rz)
    put(body, plastic, one); put(cap, lids.get(caps[i])!, one)
    // The bottle in front has lost its label: a band of red there looks like a cup.
    if (i % 3 !== 1 && i !== 5) put(label, printed, one)
    pet.add(one)
  })

  const glass = group('glass'), q = (x: number, y: number): [number, number] => [x * 0.27, y * 1.85]
  const wine = lathe([q(0, 0.03), q(0.6, 0.02), q(0.9, 0), q(1, 0.03), q(1, 0.56), q(0.95, 0.63), q(0.72, 0.71), q(0.45, 0.78), q(0.38, 0.84), q(0.36, 0.94), q(0.44, 0.945), q(0.44, 0.975), q(0.38, 1), q(0.26, 1)], 48)
  const greens = ['#16401f', '#4a2207', '#1d4f27'].map((color) => film(color, 0.82, 0.96, 'height += .004 * fbm(at * 5.); diffuseColor.rgb *= .7 + .6 * smoothstep(.2, 1., length(at.xz) * 3.6);'))
  spots.forEach(([x, y, z, rx, rz], i) => { const m = put(wine, greens[i % 3], glass); m.position.set(x, y - 0.05, z); m.rotation.set(rx, 0, rz) })

  const cardboard = group('cardboard'), kraft = board()
  ;[[-0.1, 2.15, -0.5, 1.5, -0.2, 0.06], [0.25, 2.1, -0.28, 1.35, -0.12, -0.12], [-0.3, 2.0, -0.05, 1.3, -0.05, 0.16], [0.35, 1.9, 0.16, 1.1, 0.0, -0.2], [-0.15, 1.8, 0.36, 1.2, 0.05, 0.05], [0.12, 1.66, 0.58, 1.0, 0.1, -0.04]].forEach(([x, y, z, w, rx, rz], i) => {
    const sheet = tint(new T.BoxGeometry(w, 0.075, 1.7), ['#b3936c', '#a5845d', '#bd9f78', '#98795a', '#c2a680', '#ad8c65'][i]).rotateX(0)
    const m = put(sheet, kraft, cardboard); m.position.set(x, y + 0.4, z); m.rotation.set(Math.PI / 2 + rx, 0, 0); m.rotateY(rz)
  })

  const paper = group('paper'), leaves = pages(), twine = new T.MeshStandardMaterial({ color: '#8e1a10', roughness: 0.9 })
  ;[[-0.48, 2.5, 0.1, 0.25, 0.14], [0.5, 2.45, 0.12, -0.3, -0.16], [0.0, 2.65, -0.45, 0.05, 0.03], [0.05, 2.28, 0.6, 0.12, 0.02]].forEach(([x, y, z, ry, rz], i) => {
    const bundle = new T.Group(); bundle.position.set(x, y, z); bundle.rotation.set(0.05, ry, rz)
    for (let k = 0; k < 9; k++) {
      const leaf = put(tint(new T.BoxGeometry(0.92 + rnd() * 0.04, 0.062, 0.7 + rnd() * 0.04), ['#e9e6de', '#dcd8cd', '#efede8', '#cfccc4'][(k + i) % 4]), leaves, bundle)
      leaf.position.set((rnd() - 0.5) * 0.03, (k - 4) * 0.066, (rnd() - 0.5) * 0.03)
    }
    for (const side of [0, 1]) { const tie = put(new T.TorusGeometry(0.5, 0.012, 6, 4).rotateZ(Math.PI / 4), twine, bundle); tie.scale.set(side ? 1.05 : 1.35, 0.86, 1); tie.rotation.y = side * Math.PI / 2 }
    paper.add(bundle)
  })

  const cans = group('cans'), r = 0.25, tin = lathe([[0, 0.03], [r * 0.72, 0.03], [r * 0.8, 0], [r, 0.07], [r, 0.6], [r * 0.82, 0.7], [r * 0.82, 0.72], [r * 0.76, 0.72], [r * 0.74, 0.69], [0, 0.69]], 48)
  const prints = ['#b3160c', '#e8e6e1', '#c9c6bf', '#8e1a10'].map((color) => { const m = lid(); m.color.set(color); return m })
  for (let i = 0; i < 17; i++) {
    const ring = i < 8 ? 0 : i < 14 ? 1 : 2, a = i * 2.4 + ring, far = [0.8, 0.5, 0.22][ring]
    const m = put(tin, prints[i % 4], cans); m.position.set(Math.cos(a) * far, 2.28 + ring * 0.27 + rnd() * 0.1, Math.sin(a) * far); m.rotation.set(rnd() * 2.6, rnd() * 6, rnd() * 2.6)
  }

  const iron = group('iron'), old = rust(), pipe = metal('#8d8a84', 0.42)
  spots.concat(spots.map(([x, y, z, rx, rz]) => [-z * 0.8, y - 0.1, x * 0.8, rx * 0.7, rz * 0.8])).forEach(([x, y, z, rx, rz], i) => {
    const thick = 0.05 + rnd() * 0.06, m = put(i % 5 === 2 ? lathe([[thick * 1.5, 0], [thick * 1.6, 2], [thick * 1.25, 2], [thick * 1.2, 1.6]], 28) : new T.CylinderGeometry(thick, thick, 2 + rnd() * 0.3, 18).translate(0, 1, 0), i % 5 === 2 ? pipe : old, iron)
    m.position.set(x, y - 0.35 + rnd() * 0.2, z); m.rotation.set(rx * 1.2, 0, rz * 1.3)
  })

  // Something this app has no picture for: the sack is simply full.
  const other = group('other'), mound = put(new T.SphereGeometry(1.06, 48, 24), woven(), other); mound.scale.y = 0.42; mound.position.y = 2.6
  return groups
}
